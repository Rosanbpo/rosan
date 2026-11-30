import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { FilterBar, InventoryTable, NewItemForm } from "@/components/estrutura-ui";
import { KINDS, sectionOf, type Kind } from "@/domain/inventory";
import { requireActor } from "@/server/context";
import { listInventory } from "@/server/services/inventory";

type SP = Record<string, string | undefined>;

export default async function SectionPage({ params, searchParams }: { params: Promise<{ secao: string }>; searchParams: Promise<SP> }) {
  const { secao } = await params;
  const sp = await searchParams;
  const section = sectionOf(secao);
  if (!section || section.slug === "") notFound();
  const actor = await requireActor();
  const rows = await listInventory(actor, { kinds: section.kinds, q: sp.q, impl: sp.impl, validation: sp.validation, area: sp.area, kind: sp.kind });
  const kinds = Array.isArray(section.kinds) ? section.kinds : (Object.keys(KINDS) as Kind[]);
  const from = `/estrutura/${section.slug}`;
  const registrable = section.kinds === "improvements" ? (["MELHORIA"] as Kind[]) : section.kinds === "all" ? (Object.keys(KINDS) as Kind[]) : section.kinds;
  return (
    <>
      <PageHeader title={section.label} description={section.desc} />
      {sp.ok && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{sp.ok}</p>}
      {sp.erro && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.erro}</p>}
      <FilterBar action={from} sp={sp} kinds={kinds} />
      <NewItemForm kinds={registrable} from={from} />
      <p className="mb-2 text-xs text-slate-500">{rows.length} item(ns)</p>
      <InventoryTable rows={rows} from={from} />
    </>
  );
}
