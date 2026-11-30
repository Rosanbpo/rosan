import { JOURNEY_STATUS, JOURNEY_STATUSES, journeyProgress } from "@/domain/client-journey";
import { instantToLocalDate } from "@/domain/dates";
import type { Actor } from "@/domain/permissions";
import { APP_TIMEZONE } from "@/server/config";
import * as A from "@/app/actions/jornada-cliente";
import { listJourney } from "@/server/services/client-journey";

export async function JourneyAdminTab({ actor, clientId, sp }: { actor: Actor; clientId: string; sp: Record<string, string | undefined> }) {
  const stages = await listJourney(actor, clientId);
  const visible = stages.filter((s) => s.visible);
  const prog = journeyProgress(visible);
  return (
    <div className="space-y-4">
      {sp.ok && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{sp.ok}</p>}
      {sp.erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.erro}</p>}
      <section className="card p-5">
        <h2 className="text-[15px] font-semibold text-brand-900">Jornada do cliente no portal</h2>
        <p className="mt-1 text-sm text-slate-600">É o que o cliente acompanha em “Minha jornada”. Só as etapas marcadas como visíveis aparecem. Só a equipe altera e conclui. Progresso atual: {prog.pct === null ? "sem percentual (menos de duas etapas visíveis)" : `${prog.pct}% (${prog.done} de ${prog.total})`}.</p>
        {stages.length === 0 && (
          <form action={A.applyDefaultJourneyAction.bind(null, clientId)} className="mt-3">
            <button className="btn-primary btn-sm">Criar jornada padrão da Rosan</button>
            <span className="ml-2 text-xs text-slate-500">7 etapas de implantação. Você edita depois, só para este cliente.</span>
          </form>
        )}
      </section>
      {stages.map((s, i) => (
        <details key={s.id} className="card" open={s.status !== "CONCLUIDA" && s.status !== "PROXIMA"}>
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <span className="text-sm font-medium text-brand-900">{i + 1}. {s.name}{!s.visible && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">oculta no portal</span>}</span>
            <span className="text-xs text-slate-600">{JOURNEY_STATUS[s.status as keyof typeof JOURNEY_STATUS]}{s.completedAt ? ` · ${instantToLocalDate(s.completedAt, APP_TIMEZONE).split("-").reverse().join("/")}` : ""}</span>
          </summary>
          <div className="border-t border-hair p-5">
            <form action={A.updateStageAction.bind(null, clientId, s.id)} className="grid gap-3 md:grid-cols-2">
              <label className="text-sm">Nome<input name="name" defaultValue={s.name} required className="input mt-1" /></label>
              <label className="text-sm">Situação<select name="status" defaultValue={s.status} className="input mt-1">{JOURNEY_STATUSES.map((k) => <option key={k} value={k}>{JOURNEY_STATUS[k]}</option>)}</select></label>
              <label className="text-sm md:col-span-2">Descrição (o cliente lê)<input name="description" defaultValue={s.description ?? ""} className="input mt-1" /></label>
              <label className="text-sm">Responsável pelo andamento (opcional)<input name="ownerName" defaultValue={s.ownerName ?? ""} className="input mt-1" /></label>
              <label className="text-sm">Ação necessária do cliente (opcional)<input name="clientAction" defaultValue={s.clientAction ?? ""} className="input mt-1" /></label>
              <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="visible" defaultChecked={s.visible} /> Mostrar no portal do cliente</label>
              <div className="md:col-span-2"><button className="btn-primary btn-sm">Salvar etapa</button></div>
            </form>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-hair pt-3">
              <form action={A.moveStageAction.bind(null, clientId, s.id, "up")}><button className="btn-ghost btn-sm" disabled={i === 0}>Subir</button></form>
              <form action={A.moveStageAction.bind(null, clientId, s.id, "down")}><button className="btn-ghost btn-sm" disabled={i === stages.length - 1}>Descer</button></form>
              <form action={A.deleteStageAction.bind(null, clientId, s.id)}><button className="btn-ghost btn-sm text-red-700">Remover etapa</button></form>
            </div>
          </div>
        </details>
      ))}
      <section className="card p-5">
        <h3 className="text-sm font-semibold text-brand-900">Incluir etapa</h3>
        <form action={A.addStageAction.bind(null, clientId)} className="mt-2 grid gap-2 md:grid-cols-[1fr_1.5fr_auto]">
          <input name="name" required minLength={2} placeholder="Nome da etapa" className="input" aria-label="Nome da etapa" />
          <input name="description" placeholder="Descrição (opcional)" className="input" aria-label="Descrição" />
          <button className="btn-secondary btn-sm">Incluir</button>
        </form>
      </section>
    </div>
  );
}
