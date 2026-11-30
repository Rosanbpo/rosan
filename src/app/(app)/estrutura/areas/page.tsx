import Link from "next/link";
import { areaIcon } from "@/lib/estrutura-icons";
import { Empty, Flash, Progress, SectionHeader } from "@/components/estrutura-ui";
import { cx } from "@/lib/ui";
import { requireActor } from "@/server/context";
import { AREA_LEVEL_LABEL, areaCards } from "@/server/services/inventory";
import { prisma } from "@/server/db";

export const metadata = { title: "Áreas da empresa" };

const TONE = ["bg-pastel-rose", "bg-pastel-lav", "bg-pastel-yel", "bg-pastel-sage", "bg-pastel-sky", "bg-pastel-sand"];
const LEVEL_TONE = { ESTRUTURADA: "text-emerald-700", EM_ESTRUTURACAO: "text-amber-700", INICIAL: "text-slate-500" } as const;

export default async function AreasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await requireActor();
  const [cards, descs] = await Promise.all([
    areaCards(actor),
    prisma.structureInventoryItem.findMany({ where: { organizationId: actor.organizationId, kind: "AREA" }, select: { name: true, description: true } }),
  ]);
  const desc = new Map(descs.map((d) => [d.name.toLowerCase(), d.description]));
  return (
    <>
      <SectionHeader title="Áreas da empresa" description="Cada departamento com o que já está estruturado nele. Abra uma área para ver processos, POPs, jornadas, documentos e rotinas." />
      <Flash ok={sp.ok} erro={sp.erro} />
      {cards.length === 0 ? (
        <Empty title="Nenhuma área identificada ainda">Faça o levantamento pelo botão no topo. As áreas vêm dos itens da Central que já têm área responsável.</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((a, i) => {
            const Icon = areaIcon(a.name);
            const d = desc.get(a.name.toLowerCase());
            return (
              <Link key={a.name} href={`/estrutura/areas/${a.slug}`} className="card group flex flex-col overflow-hidden transition hover:border-brand-300">
                <div className={cx("flex items-center gap-3 px-4 py-3.5", TONE[i % TONE.length])}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 text-brand-800"><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
                  <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-brand-900">{a.name}</h2>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <p className="line-clamp-2 min-h-[2.5rem] text-sm text-slate-600">{d ?? `${a.total} itens da Central ligados a esta área.`}</p>
                  <dl className="grid grid-cols-3 gap-2 text-center">
                    <div><dd className="text-lg font-semibold tabular-nums text-brand-900">{a.processes}</dd><dt className="text-[11px] text-slate-500">processos</dt></div>
                    <div><dd className="text-lg font-semibold tabular-nums text-brand-900">{a.docs}</dd><dt className="text-[11px] text-slate-500">documentos</dt></div>
                    <div><dd className="text-lg font-semibold tabular-nums text-brand-900">{a.total}</dd><dt className="text-[11px] text-slate-500">itens</dt></div>
                  </dl>
                  <div>
                    <div className="mb-1 flex justify-between text-xs"><span className={LEVEL_TONE[a.level]}>{AREA_LEVEL_LABEL[a.level]}</span><span className="tabular-nums text-slate-500">{a.pct}%</span></div>
                    <Progress pct={a.pct} label={`${a.name}: estruturação`} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
