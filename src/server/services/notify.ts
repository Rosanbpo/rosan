import { assertCan, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { sendMail } from "../mail";
import type { Rendered } from "../notify-templates";

/** Envio de e-mails por fila: cada envio fica registrado, com status, erro e possibilidade de reprocessar. */

export interface MailInput {
  organizationId: string;
  clientId?: string | null;
  kind: string;
  /** Chave de prevenção de duplicidade (já inclui o destinatário). */
  dedupeKey: string;
  audience: "CLIENTE" | "GESTORA";
  toEmail: string;
  rendered: Rendered;
}

/** Registra o e-mail na fila e tenta enviar. Chave repetida não cria nem reenvia nada. */
export async function enqueueMail(i: MailInput): Promise<{ id: string; created: boolean }> {
  const existing = await prisma.mailOutbox.findUnique({ where: { dedupeKey: i.dedupeKey }, select: { id: true } });
  if (existing) return { id: existing.id, created: false };
  let row;
  try {
    row = await prisma.mailOutbox.create({
      data: { organizationId: i.organizationId, clientId: i.clientId ?? null, kind: i.kind, dedupeKey: i.dedupeKey, audience: i.audience, toEmail: i.toEmail.toLowerCase(), subject: i.rendered.subject, html: i.rendered.html, text: i.rendered.text },
    });
  } catch {
    const again = await prisma.mailOutbox.findUnique({ where: { dedupeKey: i.dedupeKey }, select: { id: true } });
    if (again) return { id: again.id, created: false };
    throw new Error("Não foi possível registrar o e-mail na fila.");
  }
  await deliverMail(row.id);
  return { id: row.id, created: true };
}

const STALE_MS = 10 * 60 * 1000;

/** Tenta enviar um e-mail da fila. A falha guarda o erro e mantém o e-mail para novo envio. */
export async function deliverMail(id: string): Promise<"ENVIADO" | "FALHOU" | "IGNORADO"> {
  const stale = new Date(Date.now() - STALE_MS);
  const claim = await prisma.mailOutbox.updateMany({
    where: { id, OR: [{ status: { in: ["PENDENTE", "FALHOU"] } }, { status: "ENVIANDO", updatedAt: { lt: stale } }] },
    data: { status: "ENVIANDO", attempts: { increment: 1 } },
  });
  if (claim.count !== 1) return "IGNORADO";
  const m = await prisma.mailOutbox.findUniqueOrThrow({ where: { id } });
  let result: Awaited<ReturnType<typeof sendMail>>;
  try {
    result = await sendMail({ to: m.toEmail, subject: m.subject, html: m.html, text: m.text });
  } catch (e) {
    result = { ok: false, error: e instanceof Error ? e.message : "Erro inesperado no envio." };
  }
  if (result.ok) {
    await prisma.mailOutbox.update({ where: { id }, data: { status: "ENVIADO", sentAt: new Date(), lastError: null } });
    return "ENVIADO";
  }
  await prisma.mailOutbox.update({ where: { id }, data: { status: "FALHOU", lastError: result.error.slice(0, 500) } });
  return "FALHOU";
}

/** Reprocessa e-mails que falharam (um específico ou todos os da organização). */
export async function retryFailedMails(actor: Actor, id?: string) {
  assertCan(actor, "templates.manage");
  const rows = await prisma.mailOutbox.findMany({ where: { organizationId: actor.organizationId, ...(id ? { id } : { status: { in: ["FALHOU", "PENDENTE"] } }) }, select: { id: true }, take: 100 });
  let sent = 0, failed = 0;
  for (const r of rows) {
    const s = await deliverMail(r.id);
    if (s === "ENVIADO") sent++;
    else if (s === "FALHOU") failed++;
  }
  return { sent, failed };
}

export async function listOutbox(actor: Actor, f: { status?: string; clientId?: string } = {}) {
  assertCan(actor, "templates.manage");
  return prisma.mailOutbox.findMany({
    where: { organizationId: actor.organizationId, ...(f.status ? { status: f.status } : {}), ...(f.clientId ? { clientId: f.clientId } : {}) },
    orderBy: { createdAt: "desc" }, take: 200,
    select: { id: true, clientId: true, kind: true, audience: true, toEmail: true, subject: true, status: true, attempts: true, lastError: true, sentAt: true, createdAt: true },
  });
}

/** Usuários do portal que recebem avisos desta empresa (só os que já ativaram o acesso). */
export async function clientRecipients(organizationId: string, clientId: string) {
  return prisma.portalUser.findMany({ where: { organizationId, status: "ATIVO", accesses: { some: { clientId, revokedAt: null } } }, select: { id: true, name: true, email: true } });
}

/** Um e-mail por usuário do portal. Devolve quantos destinatários existem. */
export async function notifyClient(i: { organizationId: string; clientId: string; kind: string; dedupeBase: string; render: (u: { name: string }) => Rendered }) {
  const users = await clientRecipients(i.organizationId, i.clientId);
  for (const u of users) {
    await enqueueMail({ organizationId: i.organizationId, clientId: i.clientId, kind: i.kind, dedupeKey: `${i.dedupeBase}:${u.email.toLowerCase()}`, audience: "CLIENTE", toEmail: u.email, rendered: i.render(u) });
  }
  return { recipients: users.length };
}
