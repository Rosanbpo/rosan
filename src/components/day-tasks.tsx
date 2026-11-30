"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, ChevronDown, ChevronRight, Crosshair, ListChecks, Loader2, Play, Trash2 } from "lucide-react";
import { finishTaskAction, startTimerAction } from "@/app/actions/timer";
import { deleteTaskAction, postponeTaskAction } from "@/app/actions/tasks";
import { Dialog } from "./dialog";
import { startFocus } from "./focus-dock";
import type { ActionState } from "@/lib/action-state";
import { cx } from "@/lib/ui";
import { ChecklistItemRow } from "./task-work";
import { TimerMini } from "./task-timer";

export interface DayTask {
  id: string;
  title: string;
  category: string;
  dueLabel: string;
  overdue: boolean;
  waiting: boolean;
  statusLabel: string;
  priorityLabel: string;
  description?: string;
  clientName?: string | null;
  canDelete?: boolean;
  isRoutine: boolean;
  canTime: boolean;
  runningSince: string | null;
  checklist: Array<{ id: string; label: string; required: boolean; done: boolean }>;
}

function useRun(action: () => Promise<ActionState>) {
  const router = useRouter();
  const [state, run, pending] = useActionState(async (_: ActionState) => action(), null as ActionState);
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state?.at, state?.ok, router]);
  return { state, run, pending };
}

/** Botão que começa a rotina: inicia o cronômetro da primeira tarefa do dia que ainda dá para fazer. */
export function StartRoutineButton({ taskId, label }: { taskId: string | null; label: string }) {
  const start = useRun(() => startTimerAction(taskId ?? "", null));
  return (
    <form action={start.run} className="flex items-center gap-2">
      <button type="submit" disabled={!taskId || start.pending} className="btn-primary">
        {start.pending ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Play aria-hidden className="h-4 w-4" />} {label}
      </button>
      {start.state?.error && (
        <span role="alert" className="text-xs text-red-700">
          {start.state.error}
        </span>
      )}
    </form>
  );
}

/** Ações do cartão: Focar, Concluir (com confirmação), Adiar e Excluir (arquivar, com confirmação). */
function TaskActions({ t }: { t: DayTask }) {
  const router = useRouter();
  const [dlg, setDlg] = useState<null | "focus" | "done" | "postpone" | "delete">(null);
  const [minutes, setMinutes] = useState(25);
  const [record, setRecord] = useState(true);
  const [opt, setOpt] = useState<"LATER_TODAY" | "TOMORROW" | "NEXT_BUSINESS_DAY" | "CUSTOM">("LATER_TODAY");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const close = () => { setDlg(null); setErr(null); };
  const run = (fn: () => Promise<ActionState>) => start(async () => {
    const r = await fn();
    if (r?.ok) { close(); router.refresh(); } else setErr(r?.error ?? "Não foi possível concluir.");
  });
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className="btn-secondary btn-sm" onClick={() => setDlg("focus")}><Crosshair aria-hidden className="h-3.5 w-3.5" /> Focar</button>
        {!t.waiting && <button type="button" className="btn-secondary btn-sm !text-emerald-700" onClick={() => setDlg("done")}><CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> Concluir</button>}
        <button type="button" className="btn-ghost btn-sm text-slate-600" onClick={() => setDlg("postpone")}><CalendarClock aria-hidden className="h-3.5 w-3.5" /> Adiar</button>
        {t.canDelete !== false && <button type="button" className="btn-ghost btn-sm text-slate-400 hover:text-red-600" aria-label={`Excluir ${t.title}`} onClick={() => setDlg("delete")}><Trash2 aria-hidden className="h-3.5 w-3.5" /></button>}
      </div>
      {dlg === "focus" && (
        <Dialog title="Começar um foco" onClose={close}>
          <p className="text-sm text-slate-600">{t.title}</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-sm">Duração (minutos)<input type="number" min={1} max={180} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="input mt-1 w-28" /></label>
            <div className="flex gap-1.5">{[15, 25, 50].map((m) => <button key={m} type="button" className={cx("btn-sm", minutes === m ? "btn-primary" : "btn-secondary")} onClick={() => setMinutes(m)}>{m} min</button>)}</div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} /> Registrar também o tempo na tarefa</label>
          <p className="mt-2 text-xs text-slate-500">Terminar o foco não conclui a tarefa e o próximo foco nunca começa sozinho.</p>
          <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-secondary btn-sm" onClick={close}>Cancelar</button><button type="button" className="btn-primary btn-sm" onClick={() => { startFocus({ taskId: t.id, title: t.title, clientName: t.clientName, minutes, record }); close(); }}>Iniciar foco</button></div>
        </Dialog>
      )}
      {dlg === "done" && (
        <Dialog title="Concluir esta tarefa?" onClose={close}>
          <p className="text-sm text-slate-600">“{t.title}” será marcada como concluída e o registro guarda quem concluiu e quando.</p>
          {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
          <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-secondary btn-sm" onClick={close}>Voltar</button><button type="button" className="btn-primary btn-sm" disabled={pending} onClick={() => run(() => finishTaskAction(t.id, null))}>{pending && <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />} Concluir</button></div>
        </Dialog>
      )}
      {dlg === "postpone" && (
        <Dialog title="Adiar tarefa" onClose={close}>
          <fieldset className="space-y-1.5 text-sm">
            {([["LATER_TODAY", "Mais tarde hoje (daqui a 2 horas)"], ["TOMORROW", "Amanhã"], ["NEXT_BUSINESS_DAY", "Próximo dia útil"], ["CUSTOM", "Escolher data e hora"]] as const).map(([k, l]) => (
              <label key={k} className="flex items-center gap-2"><input type="radio" name={`po-${t.id}`} checked={opt === k} onChange={() => setOpt(k)} /> {l}</label>
            ))}
          </fieldset>
          {opt === "CUSTOM" && <div className="mt-3 flex gap-2"><input type="date" aria-label="Data" value={date} onChange={(e) => setDate(e.target.value)} className="input" /><input type="time" aria-label="Hora" value={time} onChange={(e) => setTime(e.target.value)} className="input w-32" /></div>}
          {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
          <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-secondary btn-sm" onClick={close}>Cancelar</button><button type="button" className="btn-primary btn-sm" disabled={pending} onClick={() => run(() => postponeTaskAction(t.id, opt, date, time))}>{pending && <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />} Adiar</button></div>
        </Dialog>
      )}
      {dlg === "delete" && (
        <Dialog title="Excluir esta tarefa?" onClose={close}>
          <p className="text-sm text-slate-600">“{t.title}” sai das listas, mas o histórico fica guardado (arquivada, não apagada).</p>
          {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
          <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-secondary btn-sm" onClick={close}>Voltar</button><button type="button" className="btn-primary btn-sm !bg-red-700" disabled={pending} onClick={() => run(() => deleteTaskAction(t.id, null, null))}>Excluir</button></div>
        </Dialog>
      )}
    </>
  );
}

export function DayTaskCard({ t }: { t: DayTask }) {
  const [open, setOpen] = useState(t.runningSince !== null);
  const done = t.checklist.filter((c) => c.done).length;
  const running = t.runningSince !== null;
  return (
    <li className={cx("rounded-lg border bg-white", running ? "border-brand-700 ring-1 ring-brand-700/30" : t.overdue ? "border-red-200" : "border-slate-200")}>
      <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
        {t.canTime ? <TimerMini taskId={t.id} runningSince={t.runningSince} /> : <span className="h-8 w-8" />}
        <div className="min-w-0 flex-1">
          <Link href={`/tarefas/${t.id}`} className="block truncate text-sm font-medium text-slate-900 hover:text-brand-700 hover:underline">
            {t.title}
          </Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            <span className={cx(t.overdue && "font-semibold text-red-700")}>{t.overdue ? `Atrasada · ${t.dueLabel}` : t.dueLabel}</span>
            <span>{t.statusLabel}</span>
            {t.waiting && <span className="font-medium text-amber-700">aguardando retorno</span>}
            {t.isRoutine && <span>rotina</span>}
          </p>
        </div>
        {t.checklist.length > 0 && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn-ghost btn-sm text-slate-600">
            <ListChecks aria-hidden className="h-3.5 w-3.5" /> {done}/{t.checklist.length}
            {open ? <ChevronDown aria-hidden className="h-3.5 w-3.5" /> : <ChevronRight aria-hidden className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
        <p className="flex min-w-0 items-center gap-2 text-xs text-slate-500">{t.priorityLabel && <span className="rounded-full bg-slate-100 px-2 py-0.5">{t.priorityLabel}</span>}{t.description && <span className="truncate">{t.description}</span>}</p>
        <TaskActions t={t} />
      </div>
      {open && t.checklist.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 px-4">
          {t.checklist.map((c) => (
            <ChecklistItemRow key={c.id} id={c.id} label={c.label} required={c.required} done={c.done} editable removable={false} />
          ))}
        </ul>
      )}
    </li>
  );
}
