import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { EstruturaCrumbs, EstruturaSideNav, EstruturaTopbar, type NavGroup } from "@/components/estrutura-shell";
import { SECTIONS } from "@/domain/inventory";
import { can } from "@/domain/permissions";
import { requireActor } from "@/server/context";
import { inventorySummary } from "@/server/services/inventory";
import { surveyAction } from "@/app/actions/estrutura";

const GROUPS: Array<[string, string[]]> = [
  ["Início", [""]],
  ["Empresa", ["organizacao", "areas", "servicos"]],
  ["Como trabalhamos", ["processos", "jornadas", "rotinas", "checklists", "prazos"]],
  ["Materiais", ["documentos", "mensagens"]],
  ["Gestão", ["indicadores", "sistemas", "integracoes"]],
  ["Controle", ["auditoria", "melhorias"]],
];

export default async function EstruturaLayout({ children }: { children: ReactNode }) {
  const actor = await requireActor();
  if (!can(actor, "templates.manage")) redirect("/biblioteca");
  const sum = await inventorySummary(actor);
  const count = (slug: string) => {
    const s = SECTIONS.find((x) => x.slug === slug)!;
    if (slug === "areas") return sum.areas;
    if (slug === "auditoria") return sum.aguardando;
    if (slug === "melhorias") return sum.ajustes + sum.revisao + sum.duplicados;
    if (Array.isArray(s.kinds)) return s.kinds.reduce((n, k) => n + (sum.byKind[k] ?? 0), 0);
    return undefined;
  };
  const groups: NavGroup[] = GROUPS.map(([title, slugs]) => ({ title, items: slugs.map((slug) => ({ slug, label: SECTIONS.find((s) => s.slug === slug)!.label, count: count(slug) })) }));
  const alerts = [
    { label: "Necessitam ajustes", count: sum.ajustes, href: "/estrutura/auditoria?validation=NECESSITA_AJUSTES" },
    { label: "Reprovados", count: sum.reprovados, href: "/estrutura/auditoria?validation=REPROVADO" },
    { label: "Precisam de revisão", count: sum.revisao, href: "/estrutura/auditoria?impl=PRECISA_REVISAO" },
    { label: "Possíveis duplicidades", count: sum.duplicados, href: "/estrutura/auditoria?impl=DUPLICADO" },
  ];
  const labels = Object.fromEntries(SECTIONS.map((s) => [s.slug, s.label]));
  return (
    <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-8">
      <EstruturaSideNav groups={groups} />
      <div className="min-w-0">
        <Suspense fallback={<div className="mb-5 h-9" />}><EstruturaTopbar alerts={alerts} survey={surveyAction} /></Suspense>
        <EstruturaCrumbs labels={labels} />
        {children}
      </div>
    </div>
  );
}
