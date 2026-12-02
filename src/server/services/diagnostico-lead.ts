import { z } from "zod";
import { prisma } from "@/server/db";

export const SOURCE = "Diagnóstico gratuito";
export const NEXT_ACTION = "Retornar contato do diagnóstico";

const text = (max: number) => z.string().trim().min(1).max(max);

export const diagnosticoSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  nome: text(200),
  empresa: text(200),
  whatsapp: text(40),
  email: z.string().trim().max(200).email().optional().or(z.literal("")),
  pontuacao: z.number().finite(),
  classificacao: text(100),
  pontosAtencao: z.array(z.string().trim().min(1).max(300)).max(3).default([]),
  data: text(40),
  horario: text(20),
  /** Respostas do diagnóstico: lista de { pergunta, resposta } ou objeto { pergunta: resposta }. */
  respostas: z
    .union([
      z.array(z.object({ pergunta: text(500), resposta: z.union([z.string(), z.number(), z.boolean()]).transform((v) => String(v).slice(0, 1000)) })).max(100),
      z.record(z.string().max(500), z.union([z.string(), z.number(), z.boolean()]).transform((v) => String(v).slice(0, 1000))),
    ])
    .optional(),
});
export type DiagnosticoPayload = z.infer<typeof diagnosticoSchema>;

export function normalizeAnswers(r: DiagnosticoPayload["respostas"]): { pergunta: string; resposta: string }[] {
  if (!r) return [];
  return Array.isArray(r) ? r : Object.entries(r).map(([pergunta, resposta]) => ({ pergunta, resposta }));
}

export const digits = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

/** Telefones iguais mesmo com +55, parênteses ou traços diferentes. */
export function samePhone(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = digits(a);
  const y = digits(b);
  if (x.length < 8 || y.length < 8) return false;
  return x === y || x.endsWith(y) || y.endsWith(x);
}

export function buildNotes(p: DiagnosticoPayload): string {
  const pontos = p.pontosAtencao.length ? p.pontosAtencao.join("; ") : "nenhum informado";
  return `Diagnóstico gratuito em ${p.data} ${p.horario} — ${p.pontuacao}/40 (${p.classificacao}). Pontos de atenção: ${pontos}.`;
}

/** Hoje no fuso da empresa, como data (sem hora) para colunas @db.Date. */
export function todayDate(now = new Date(), tz = process.env.APP_TIMEZONE || "America/Sao_Paulo"): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** Organização e responsável (Roberta). Se não achar pelo nome, usa o administrador mais antigo. */
async function resolveOwner() {
  const base = { active: true, user: { active: true } };
  const byName = await prisma.membership.findFirst({
    where: { ...base, user: { active: true, name: { contains: "Roberta", mode: "insensitive" } } },
    orderBy: { createdAt: "asc" },
    select: { userId: true, organizationId: true },
  });
  if (byName) return byName;
  return prisma.membership.findFirst({ where: { ...base, role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { userId: true, organizationId: true } });
}

export async function saveDiagnosticoLead(p: DiagnosticoPayload): Promise<{ leadId: string; created: boolean } | null> {
  const owner = await resolveOwner();
  if (!owner) return null;
  const { userId, organizationId } = owner;
  const email = p.email?.toLowerCase() || null;
  const notes = buildNotes(p);
  const nextActionAt = todayDate();
  const answers = normalizeAnswers(p.respostas);

  const previous = await prisma.lead.findMany({
    where: { organizationId, source: SOURCE },
    select: { id: true, contactEmail: true, contactPhone: true, notes: true },
  });
  const found = previous.find((l) => (email && l.contactEmail?.toLowerCase() === email) || samePhone(l.contactPhone, p.whatsapp));

  if (found) {
    await prisma.lead.update({
      where: { id: found.id },
      data: {
        companyName: p.empresa,
        contactName: p.nome,
        contactPhone: p.whatsapp,
        ...(email ? { contactEmail: email } : {}),
        nextAction: NEXT_ACTION,
        nextActionAt,
        ...(answers.length ? { diagnosticAnswers: answers } : {}),
        notes: found.notes ? `${found.notes}\n${notes}` : notes,
      },
    });
    await prisma.leadActivity.create({ data: { leadId: found.id, authorId: userId, kind: "NOTA", body: `Novo diagnóstico recebido (id ${p.id}). ${notes}` } });
    return { leadId: found.id, created: false };
  }

  const lead = await prisma.lead.create({
    data: {
      organizationId,
      companyName: p.empresa,
      contactName: p.nome,
      contactPhone: p.whatsapp,
      contactEmail: email,
      source: SOURCE,
      stage: "NOVO",
      ownerId: userId,
      nextAction: NEXT_ACTION,
      nextActionAt,
      notes,
      ...(answers.length ? { diagnosticAnswers: answers } : {}),
    },
    select: { id: true },
  });
  await prisma.leadActivity.create({ data: { leadId: lead.id, authorId: userId, kind: "NOTA", body: `Lead criado pelo Diagnóstico gratuito (id ${p.id}).` } });
  return { leadId: lead.id, created: true };
}
