import { NextResponse } from "next/server";
import { getPortalSession, portalBaseUrl, portalPath } from "@/server/portal-session";
import { dashboardSsoConfig, dashboardSsoRedirect } from "@/server/dashboard-sso";

export const dynamic = "force-dynamic";

const NO_CACHE = { "cache-control": "no-store", "referrer-policy": "no-referrer" };

/**
 * Abre o Dashboard Financeiro com um bilhete assinado (60 s, uso único no dashboard).
 * A empresa (`emp`) e o usuário (`sub`) vêm só da sessão do portal no servidor.
 */
export async function GET(req: Request) {
  const s = await getPortalSession();
  const wanted = new URL(req.url).searchParams.get("empresa");
  const r = dashboardSsoRedirect(s, dashboardSsoConfig(), wanted);
  const base = await portalBaseUrl();
  const location = r.kind === "dashboard" ? r.location : `${base}${portalPath(r.kind === "login" ? "/portal/login" : "/portal/dashboard")}`;
  return new NextResponse(null, { status: 303, headers: { location, ...NO_CACHE } });
}
