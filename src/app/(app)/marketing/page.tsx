import Link from "next/link";
import { Film, LayoutGrid } from "lucide-react";
import { MarketingHero } from "@/components/marketing-hero";
import { MarketingTabs } from "@/components/marketing-tabs";
import { summarize, type OverviewItem } from "@/domain/marketing-overview";
import { POST_STATUS_LABEL, type PostStatus } from "@/domain/marketing";
import { cx } from "@/lib/ui";
import { requireActor } from "@/server/context";
import { listIdeas, listCalendar } from "@/server/services/marketing";

export const metadata = { title: "Visão geral · Marketing" };

const WD = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default async function MarketingOverviewPage() {
  const actor = await requireActor();
  const [ideas, calendar] = await Promise.all([listIdeas(actor), listCalendar(actor)]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const dated = new Map(calendar.map((c) => [c.id, c]));
  const items: OverviewItem[] = ideas.map((i) => {
    const c = dated.get(i.id);
    return { id: i.id, title: i.title, status: i.status, format: c?.format ?? "CARROSSEL", approved: c?.approved ?? false, scheduled: c?.scheduled ?? false, publishTime: c?.publishTime ?? "12:00", date: i.publishOn ? (i.publishOn as Date).toISOString().slice(0, 10) : null };
  });
  const s = summarize(items, today);
  const tiles: Array<[number, string, boolean?]> = [
    [s.planned, "previstas na semana"],
    [s.inProduction, "em produção"],
    [s.awaitingApproval, "aguardando aprovação"],
    [s.ready, "prontas para agendar"],
    [s.scheduled, "agendadas"],
    [s.published, "publicadas"],
    [s.late.length, "atrasadas", true],
  ];
  return (
    <>
      <MarketingHero actor={actor} />
      <MarketingTabs active="visao" />

      <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {tiles.map(([n, l, warn]) => (
          <li key={l} className={cx("card p-4", warn && n > 0 && "border-amber-300 bg-amber-50/60")}>
            <p className={cx("text-3xl font-semibold tracking-tight", warn && n > 0 ? "text-amber-800" : "text-brand-900")}>{n}</p>
            <p className="mt-1 text-xs text-slate-600">{l}</p>
          </li>
        ))}
      </ul>

      <div className="grid gap-5 xl:grid-cols-3">
        <section className="card p-5 xl:col-span-2" aria-label="Semana">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-brand-900">Esta semana</h2>
            <Link href="/marketing/calendario" className="text-xs text-brand-700 hover:underline">Abrir calendário</Link>
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {s.weekDays.map((d, n) => {
              const list = s.week.filter((i) => i.date === d);
              return (
                <li key={d} className={cx("rounded-xl border p-2 text-xs", d === today ? "border-brand-900 bg-brand-900/5" : "border-slate-200")}>
                  <p className="mb-1.5 font-medium text-slate-700">{WD[n]} {dm(d)}</p>
                  {list.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 px-1.5 py-2 text-center text-slate-400">livre</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {list.map((i) => {
                        const Icon = i.format === "REEL" ? Film : LayoutGrid;
                        return (
                          <li key={i.id}>
                            <Link href={`/marketing/${i.id}`} className="block rounded-lg bg-slate-50 p-1.5 hover:bg-slate-100">
                              <span className="flex items-center gap-1 font-medium text-slate-800"><Icon aria-hidden className="h-3 w-3 shrink-0" /> {i.publishTime}</span>
                              <span className="line-clamp-2 text-slate-600">{i.title}</span>
                              <span className="mt-0.5 block text-[11px] text-slate-500">{i.status === "PUBLICADO" ? "Publicado" : i.scheduled ? "Agendado" : POST_STATUS_LABEL[i.status as PostStatus]}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <div className="space-y-5">
          <section className="card p-5" aria-label="Atrasadas">
            <h2 className="mb-2 text-sm font-semibold text-brand-900">Conteúdos atrasados</h2>
            {s.late.length === 0 ? (
              <p className="text-sm text-slate-600">Nada atrasado. O calendário está em dia.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {s.late.slice(0, 5).map((i) => (
                  <li key={i.id}>
                    <Link href={`/marketing/${i.id}`} className="font-medium text-amber-900 hover:underline">{i.title}</Link>
                    <span className="block text-xs text-slate-500">previsto para {dm(i.date!)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-5" aria-label="Banco de ideias">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-brand-900">Banco de ideias</h2>
              <Link href="/marketing/ideias" className="text-xs text-brand-700 hover:underline">Ver tudo</Link>
            </div>
            {s.ideasBank.length === 0 ? (
              <p className="text-sm text-slate-600">Nenhuma ideia guardada sem data. Peça uma nova rodada de pautas na conversa de planejamento.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {s.ideasBank.slice(0, 5).map((i) => (
                  <li key={i.id}><Link href={`/marketing/${i.id}`} className="text-slate-800 hover:underline">{i.title}</Link></li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
