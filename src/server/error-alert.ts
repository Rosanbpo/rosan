import { createHash } from "node:crypto";
import { prisma } from "./db";
import { enqueueMail } from "./services/notify";

/** Avisa a administradora por e-mail quando uma página ou ação quebra. Um aviso por erro por dia; nunca derruba a requisição. */
export async function alertServerError(err: unknown, where: { path: string; method: string }) {
  try {
    const e = err instanceof Error ? err : new Error(String(err));
    // Erros esperados do Next (redirect, notFound) não são falhas.
    if (/NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK/.test(`${e.message} ${(e as { digest?: string }).digest ?? ""}`)) return;
    const admin = await prisma.membership.findFirst({
      where: { role: "ADMIN", active: true },
      orderBy: { createdAt: "asc" },
      select: { organizationId: true, user: { select: { email: true } } },
    });
    if (!admin?.user.email) return;
    const day = new Date().toISOString().slice(0, 10);
    const key = createHash("sha1").update(`${where.path}|${e.message}`).digest("hex").slice(0, 16);
    const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
    const stack = (e.stack ?? e.message).split("\n").slice(0, 8).join("\n");
    await enqueueMail({
      organizationId: admin.organizationId,
      kind: "ERRO_SISTEMA",
      dedupeKey: `erro:${key}:${day}`,
      audience: "GESTORA",
      toEmail: admin.user.email,
      rendered: {
        subject: `Erro na Central: ${where.method} ${where.path}`,
        html: `<p>Algo deu errado na Central.</p><p><b>${esc(where.method)} ${esc(where.path)}</b></p><pre style="white-space:pre-wrap">${esc(stack)}</pre>`,
        text: `Algo deu errado na Central.\n${where.method} ${where.path}\n\n${stack}`,
      },
    });
  } catch (inner) {
    console.error("[alerta-erro] não foi possível avisar", inner);
  }
}
