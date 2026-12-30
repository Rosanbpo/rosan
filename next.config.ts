import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Fontes e logo dos slides do Instagram são lidos do disco em tempo de execução.
  outputFileTracingIncludes: {
    "/marketing/[id]/slide/[n]": ["./src/assets/marketing/**"],
    "/marketing/identidade/previa": ["./src/assets/marketing/**"],
  },
  // Telas que viraram abas de "Hoje" e "Gestão": o endereço antigo leva à aba certa (a query segue junto).
  async redirects() {
    // No domínio próprio do portal do cliente (PORTAL_HOST) os endereços são do portal (/pendencias, /relatorios...), então não redireciona lá.
    const portalHost = process.env.PORTAL_HOST;
    const to = (from: string, dest: string) => ({ source: from, destination: dest, permanent: false, ...(portalHost ? { missing: [{ type: "host" as const, value: portalHost }] } : {}) });
    return [
      to("/pendencias", "/tarefas?view=pendencias"),
      to("/avulsas", "/tarefas?view=avulsas"),
      to("/foco", "/hoje?aba=foco"),
      to("/foco/resumo", "/hoje?aba=foco-resumo"),
      to("/resumo-dia", "/hoje?aba=resumo-dia"),
      to("/resumo", "/hoje?aba=resumo"),
      to("/minha-operacao", "/hoje"),
      to("/executivo", "/gestao"),
      to("/painel", "/gestao?aba=operacao"),
      to("/equipe", "/gestao?aba=equipe"),
      to("/carteira", "/gestao?aba=rentabilidade"),
      to("/metas", "/gestao?aba=metas"),
      to("/simulador", "/gestao?aba=simulador"),
      to("/churn", "/gestao?aba=saidas"),
      to("/relatorios", "/gestao?aba=relatorios"),
      to("/central", "/gestao?aba=clientes"),
      to("/comercial", "/crm"),
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
