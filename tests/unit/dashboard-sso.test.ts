import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { dashboardSsoConfig, dashboardSsoRedirect, signDashboardTicket } from "@/server/dashboard-sso";

const SECRET = "s".repeat(40);
const cfg = { url: "https://dashboard.rosanfinancas.com.br", secret: SECRET };
const session = { user: { id: "usuario-portal-1" }, clients: [{ id: "cmvtljf3b002al708ueyjdu16" }, { id: "outra-empresa" }] };
const parse = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

describe("SSO do portal para o Dashboard Financeiro", () => {
  it("monta a carga correta", () => {
    const now = Date.UTC(2026, 11, 21, 12, 0, 0);
    const [h, p] = signDashboardTicket({ emp: "cmvtljf3b002al708ueyjdu16", sub: "usuario-portal-1", secret: SECRET, now }).split(".");
    expect(parse(h!)).toEqual({ alg: "HS256", typ: "JWT" });
    const c = parse(p!);
    expect(c).toMatchObject({ iss: "central-rosan", aud: "dashboard-rosan", emp: "cmvtljf3b002al708ueyjdu16", sub: "usuario-portal-1", iat: now / 1000 });
    expect(c.jti).toMatch(/^[0-9a-f-]{36}$/);
    expect(c.exp - c.iat).toBeLessThanOrEqual(60);
    expect(c.exp).toBeGreaterThan(c.iat);
  });

  it("gera assinatura verificável e jti diferente a cada bilhete", () => {
    const t = signDashboardTicket({ emp: "e", sub: "u", secret: SECRET });
    const [h, p, sig] = t.split(".");
    expect(createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url")).toBe(sig);
    expect(createHmac("sha256", "x".repeat(40)).update(`${h}.${p}`).digest("base64url")).not.toBe(sig);
    expect(parse(signDashboardTicket({ emp: "e", sub: "u", secret: SECRET }).split(".")[1]!).jti).not.toBe(parse(p!).jti);
  });

  it("sem sessão não gera bilhete", () => {
    expect(dashboardSsoRedirect(null, cfg)).toEqual({ kind: "login" });
    expect(dashboardSsoRedirect({ user: { id: "u" }, clients: [] }, cfg)).toEqual({ kind: "login" });
  });

  it("empresa vem da sessão: valor de fora das empresas do usuário é ignorado", () => {
    const r = dashboardSsoRedirect(session, cfg, "empresa-de-outro-cliente");
    if (r.kind !== "dashboard") throw new Error("esperava dashboard");
    const url = new URL(r.location);
    expect(url.origin + url.pathname).toBe("https://dashboard.rosanfinancas.com.br/entrar");
    expect(parse(url.searchParams.get("bilhete")!.split(".")[1]!).emp).toBe("cmvtljf3b002al708ueyjdu16");
    const r2 = dashboardSsoRedirect(session, cfg, "outra-empresa");
    if (r2.kind !== "dashboard") throw new Error("esperava dashboard");
    expect(parse(new URL(r2.location).searchParams.get("bilhete")!.split(".")[1]!).emp).toBe("outra-empresa");
  });

  it("só fica ativo com as duas variáveis e segredo de 32+ caracteres", () => {
    expect(dashboardSsoConfig({})).toBeNull();
    expect(dashboardSsoConfig({ DASHBOARD_SSO_SEGREDO: "curto", DASHBOARD_URL: cfg.url })).toBeNull();
    expect(dashboardSsoConfig({ DASHBOARD_SSO_SEGREDO: SECRET })).toBeNull();
    expect(dashboardSsoConfig({ DASHBOARD_SSO_SEGREDO: SECRET, DASHBOARD_URL: `${cfg.url}/` })).toEqual(cfg);
    expect(dashboardSsoRedirect(session, null)).toEqual({ kind: "indisponivel" });
  });
});
