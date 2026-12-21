import { createHmac, randomUUID } from "node:crypto";

/**
 * SSO do Portal do Cliente para o Dashboard Financeiro (dashboard.rosanfinancas.com.br).
 * A Central assina um bilhete curto (JWT HS256) com a empresa e o usuário da SESSÃO do portal.
 * Nada aqui vem do navegador: quem chama passa os ids já conferidos pela sessão.
 */
export const DASHBOARD_SSO_ISS = "central-rosan";
export const DASHBOARD_SSO_AUD = "dashboard-rosan";
export const DASHBOARD_SSO_TTL = 60;
const MIN_SECRET = 32;

export interface DashboardSsoConfig { url: string; secret: string }

/** Só devolve a configuração se as duas variáveis existirem e o segredo tiver 32+ caracteres. */
export function dashboardSsoConfig(env: Record<string, string | undefined> = process.env): DashboardSsoConfig | null {
  const secret = env.DASHBOARD_SSO_SEGREDO ?? "";
  const url = (env.DASHBOARD_URL ?? "").trim().replace(/\/+$/, "");
  if (secret.length < MIN_SECRET || !/^https?:\/\/[^\s/]+/i.test(url)) return null;
  return { url, secret };
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

export function signDashboardTicket(input: { emp: string; sub: string; secret: string; now?: number; jti?: string }): string {
  const iat = Math.floor((input.now ?? Date.now()) / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = { iss: DASHBOARD_SSO_ISS, aud: DASHBOARD_SSO_AUD, emp: input.emp, sub: input.sub, jti: input.jti ?? randomUUID(), iat, exp: iat + DASHBOARD_SSO_TTL };
  const body = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  return `${body}.${createHmac("sha256", input.secret).update(body).digest("base64url")}`;
}

/** Endereço de entrada no dashboard com o bilhete. */
export function dashboardEntryUrl(cfg: DashboardSsoConfig, ticket: string) {
  return `${cfg.url}/entrar?bilhete=${encodeURIComponent(ticket)}`;
}

/**
 * Decide para onde mandar o usuário. Sem sessão ou sem configuração, não gera bilhete.
 * `wanted` só escolhe entre as empresas que a própria sessão já permite (usuário com mais de uma empresa).
 */
export function dashboardSsoRedirect(
  session: { user: { id: string }; clients: { id: string }[] } | null,
  cfg: DashboardSsoConfig | null,
  wanted?: string | null,
  now?: number,
): { kind: "login" } | { kind: "indisponivel" } | { kind: "dashboard"; location: string } {
  if (!session || !session.clients.length) return { kind: "login" };
  if (!cfg) return { kind: "indisponivel" };
  const emp = session.clients.find((c) => c.id === wanted)?.id ?? session.clients[0]!.id;
  return { kind: "dashboard", location: dashboardEntryUrl(cfg, signDashboardTicket({ emp, sub: session.user.id, secret: cfg.secret, now })) };
}
