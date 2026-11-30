import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { HUB_AREAS } from "@/domain/estrutura-hub";
import { can } from "@/domain/permissions";
import { requireActor } from "@/server/context";
import { structureOverview } from "@/server/services/structure";
import { cx } from "@/lib/ui";

export const metadata = { title: "Estrutura Rosan" };

const TONE: Record<string, string> = {
  rose: "bg-pastel-rose", lav: "bg-pastel-lav", yel: "bg-pastel-yel", sage: "bg-pastel-sage", sky: "bg-pastel-sky", sand: "bg-pastel-sand",
};

export default async function EstruturaPage() {
  const actor = await requireActor();
  if (!can(actor, "templates.manage")) redirect("/biblioteca");
  const map = await structureOverview(actor);
  const items = map.flatMap((a) => a.items);
  const total = items.length;
  const ok = items.filter((i) => i.status === "VALIDADO").length;
  const adjust = items.filter((i) => i.status === "AJUSTAR").length;
  const links = items.filter((i) => i.url).length;
  const pct = total ? Math.round((ok / total) * 100) : 0;

  return (
    <>
      <PageHeader title="Estrutura Rosan" description="Tudo o que faz a Rosan funcionar, em um só lugar: veja, valide, altere e acrescente. O que está aqui alimenta as tarefas, a jornada e o CRM." />
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <div className="card p-4"><p className="text-xs text-slate-500">Itens mapeados</p><p className="mt-1 text-2xl font-semibold text-brand-900">{total}</p></div>
        <div className="card p-4"><p className="text-xs text-slate-500">Validados</p><p className="mt-1 text-2xl font-semibold text-brand-900">{ok} <span className="text-sm font-normal text-slate-500">({pct}%)</span></p></div>
        <div className="card p-4"><p className="text-xs text-slate-500">Para ajustar</p><p className="mt-1 text-2xl font-semibold text-brand-900">{adjust}</p></div>
        <div className="card p-4"><p className="text-xs text-slate-500">Com link (slides, docs)</p><p className="mt-1 text-2xl font-semibold text-brand-900">{links}</p></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {HUB_AREAS.map((h) => {
          const parts = map.filter((a) => h.mapIds.includes(a.id));
          const its = parts.flatMap((a) => a.items);
          const done = its.filter((i) => i.status === "VALIDADO").length;
          const p = its.length ? Math.round((done / its.length) * 100) : 0;
          const todo = its.filter((i) => i.status !== "VALIDADO").slice(0, 4);
          return (
            <section key={h.id} className="card overflow-hidden">
              <div className={cx("flex items-start gap-3 p-4", TONE[h.tone])}>
                <span className="text-2xl" aria-hidden>{h.emoji}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-brand-900">{h.title}</h2>
                  <p className="mt-0.5 text-sm text-slate-600">{h.desc}</p>
                </div>
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500"><span>{done} de {its.length} validados</span><span>{p}%</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${p}%` }} /></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {h.links.map((l) => <Link key={l.href + l.label} href={l.href} className="rounded-full border border-hair bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-brand-300">{l.label}</Link>)}
                </div>
                {todo.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-500">Próximos a revisar</p>
                    <ul className="mt-1 space-y-0.5 text-sm text-slate-700">
                      {todo.map((i) => <li key={i.key} className="truncate">{i.status === "AJUSTAR" ? "✏️" : "⏳"} {i.title}</li>)}
                    </ul>
                  </div>
                )}
                <Link href={`/biblioteca?secao=visao#${parts[0]?.id ?? ""}`} className="btn-secondary btn-sm inline-block">Ver todos os itens, validar e acrescentar</Link>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
