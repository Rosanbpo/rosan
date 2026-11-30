import "server-only";
import { portalPath } from "./portal-session";
import type { PortalSession } from "./services/portal-auth";
import type { ViewCtx } from "@/components/portal-views";

type SP = Record<string, string | undefined>;

/** Contexto das telas do portal real. A empresa vem do vínculo do usuário, nunca de um valor solto da URL. */
export function portalViewCtx(session: PortalSession, sp: SP): ViewCtx {
  const clientId = session.clients.find((c) => c.id === sp.empresa)?.id ?? session.clients[0]!.id;
  const q = session.clients.length > 1 ? `?empresa=${clientId}` : "";
  return {
    session, clientId, base: portalPath("/portal").replace(/\/$/, ""),
    fileHref: (id) => `${portalPath(`/portal/relatorios/${id}/arquivo`)}${q}`,
    flash: sp.ok ? { ok: sp.ok } : sp.erro ? { erro: sp.erro } : undefined,
  };
}
