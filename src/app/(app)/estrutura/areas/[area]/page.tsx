import { notFound } from "next/navigation";
import { Flash, InventoryTable, Progress, SectionHeader, StatCard, Tabs } from "@/components/estrutura-ui";
import { type Kind } from "@/domain/inventory";
import { requireActor } from "@/server/context";
import { AREA_LEVEL_LABEL, areaCards, listInventory } from "@/server/services/inventory";
import { ProcessList } from "@/components/estrutura-process";
import { listProcesses } from "@/server/services/inventory";

const TABS: Array<{ key: string; label: string; kinds: Kind[] }> = [
  { key: "processos", label: "Processos", kinds: ["PROCESSO"] },
  { key: "pops", label: "POPs", kinds: ["POP"] },
  { key: "jornadas", label: "Jornadas", kinds: ["JORNADA"] },
  { key: "documentos", label: "Documentos", kinds: ["DOCUMENTO", "MODELO", "LINK"] },
  { key: "comunicacao", label: "Comunicação", kinds: ["MENSAGEM", "EMAIL"] },
  { key: "rotinas", label: "Rotinas", kinds: ["TAREFA_RECORRENTE", "AUTOMACAO", "CHECKLIST", "PRAZO"] },
  { key: "indicadores", label: "Indicadores", kinds: ["INDICADOR"] },
];

export default async function AreaPage({ params, searchParams }: { params: Promise<{ area: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { area: raw } = await params;
  const sp = await searchParams;
  let name = raw;
  try { name = decodeURIComponent(raw); } catch { /* mantém o texto */ }
  const actor = await requireActor();
  const [cards, all] = await Promise.all([areaCards(actor), listInventory(actor, { kinds: "all", area: name })]);
  const card = cards.find((c) => c.name === name);
  if (!card) notFound();
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS.find((t) => all.some((i) => t.kinds.includes(i.kind as Kind))) ?? TABS[0]!;
  const count = (t: (typeof TABS)[number]) => all.filter((i) => t.kinds.includes(i.kind as Kind)).length;
  const rows = all.filter((i) => tab.kinds.includes(i.kind as Kind));
  const from = `/estrutura/areas/${raw}?tab=${tab.key}`;
  const procs = tab.key === "processos" || tab.key === "pops" ? (await listProcesses(actor, { area: name })).filter((p) => (tab.key === "pops" ? p.kind === "POP" : p.kind === "PROCESSO")) : [];
  return (
    <>
      <SectionHeader title={name} description={`${AREA_LEVEL_LABEL[card.level]} · ${card.implemented} de ${card.total} itens implementados nesta área.`} />
      <Flash ok={sp.ok} erro={sp.erro} />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Itens da área" value={card.total} />
        <StatCard label="Processos e POPs" value={card.processes} />
        <StatCard label="Documentos e mensagens" value={card.docs} />
        <div className="card p-4"><p className="text-xs text-slate-500">Estruturação</p><p className="mt-1 text-2xl font-semibold tabular-nums text-brand-900">{card.pct}%</p><div className="mt-2"><Progress pct={card.pct} label="Estruturação" /></div></div>
      </div>
      <Tabs current={tab.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: `/estrutura/areas/${raw}?tab=${t.key}`, count: count(t) }))} />
      {tab.key === "processos" || tab.key === "pops" ? <ProcessList rows={procs} view="list" /> : <InventoryTable rows={rows} from={from} />}
      <p className="mt-3 text-xs text-slate-400">{tab.key === "processos" || tab.key === "pops" ? procs.length : rows.length} item(ns) nesta aba.</p>
    </>
  );
}
