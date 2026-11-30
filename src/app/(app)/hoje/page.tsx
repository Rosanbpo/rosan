import Link from "next/link";
import { ChevronRight, Inbox } from "lucide-react";
import { addDays, instantToLocalDate, localDateTimeToInstant } from "@/domain/dates";
import { EmptyState, PageHeader } from "@/components/ui/layout";
import { cx } from "@/lib/ui";
import { APP_TIMEZONE } from "@/server/config";
import { requireActor } from "@/server/context";
import { dayOverview } from "@/server/services/tasks";

export const metadata = { title: "Hoje" };

export default async function TodayPage() {
  const actor = await requireActor();
  const now = new Date();
  const today = instantToLocalDate(now, APP_TIMEZONE);
  const start = localDateTimeToInstant(today, "00:00", APP_TIMEZONE);
  const end = localDateTimeToInstant(addDays(today, 1), "00:00", APP_TIMEZONE);
  const rows = await dayOverview(actor, start, end);
  const todayTotal = rows.reduce((n, r) => n + r.today, 0);
  const lateTotal = rows.reduce((n, r) => n + r.late, 0);
  const label = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: APP_TIMEZONE }).format(now);

  const doneTotal = rows.reduce((n, r) => n + r.done, 0);
  const tones = ["bg-pastel-lav", "bg-pastel-sage", "bg-pastel-sky", "bg-pastel-yel", "bg-pastel-rose"];

  return (
    <>
      <PageHeader
        title="Hoje, por cliente"
        description={`${label} · ${todayTotal} para hoje${lateTotal ? ` · ${lateTotal} atrasadas` : ""}${doneTotal ? ` · ${doneTotal} concluídas` : ""}. Abra um cliente, faça o que está previsto para hoje, registre o que ficou pendente e passe para o próximo.`}
      />
      {rows.length === 0 ? (
        <EmptyState title="Nada pendente para hoje" description="Não há tarefas abertas com prazo até hoje." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r, i) => {
            const href = r.clientId ? `/clientes/${r.clientId}?aba=hoje` : "/avulsas";
            const all = r.total + r.done;
            const finished = r.total === 0;
            return (
              <li key={r.clientId ?? "avulsas"}>
                <Link href={href} className="card group block p-5 transition-shadow hover:shadow-[0_14px_36px_rgba(15,30,58,0.09)]">
                  <span className="flex items-center gap-3">
                    <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-brand-900", r.clientId ? tones[i % tones.length] : "bg-brand-100")}>
                      {r.clientId ? r.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") : <Inbox aria-hidden className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-brand-900">{r.clientId ? r.name : "Avulsas"}</span>
                      <span className="block text-xs text-slate-500">{finished ? "Concluído hoje" : `${r.done} de ${all} tarefas concluídas`}</span>
                    </span>
                    {finished && <span className="rounded-full bg-pastel-sage px-2.5 py-1 text-xs text-brand-900">Concluído</span>}
                    <ChevronRight aria-hidden className="h-4 w-4 text-slate-300 group-hover:text-brand-700" />
                  </span>
                  <span className="mt-4 block h-1.5 rounded-full bg-brand-50"><span className="block h-full rounded-full bg-gold" style={{ width: `${all ? Math.round((r.done / all) * 100) : 0}%` }} /></span>
                  <span className="mt-3 flex flex-wrap gap-2 text-xs">
                    {r.late > 0 && <span className="rounded-full bg-pastel-rose px-2.5 py-1 text-red-700">{r.late} atrasada{r.late === 1 ? "" : "s"}</span>}
                    {r.today > 0 && <span className="rounded-full bg-pastel-yel px-2.5 py-1 text-brand-900">{r.today} para hoje</span>}
                    {r.waiting > 0 && <span className="rounded-full bg-pastel-lav px-2.5 py-1 text-brand-900">{r.waiting} aguardando</span>}
                    {r.late === 0 && r.today === 0 && r.waiting === 0 && <span className="rounded-full bg-brand-50 px-2.5 py-1 text-slate-600">Sem alertas</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
