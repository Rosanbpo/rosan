import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { ClientReminders } from "@/components/client-reminders";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Pomodoro } from "@/components/pomodoro";
import { quickClientTaskAction } from "@/app/actions/tasks";
import { startClosingAction, toggleClosingItemAction } from "@/app/actions/closings";
import { closingProgress } from "@/domain/closing";
import { TASK_CATEGORIES } from "@/domain/enums";
import { focusStats } from "@/server/services/focus";
import { listPendings } from "@/server/services/pendings";
import { currentCompetence, getClosing } from "@/server/services/closings";
import { QuickNotes } from "@/components/quick-notes";
import { listQuickNotes } from "@/server/services/quick-notes";
import { DayTaskCard, StartRoutineButton, type DayTask } from "@/components/day-tasks";
import { addDays, instantToLocalDate, localDateTimeToInstant } from "@/domain/dates";
import { CATEGORY_LABEL, PRIORITY_LABEL, STATUS_LABEL, type Priority, type TaskCategory, type TaskStatus } from "@/domain/enums";
import { isOverdue, taskRights } from "@/domain/task-rules";
import { fmtDateTime } from "@/lib/format";
import { APP_TIMEZONE } from "@/server/config";
import { requireActor } from "@/server/context";
import { listReminders } from "@/server/services/client-reminders";
import { assignableUsers, checklistsOf, dayOverview, listTasks } from "@/server/services/tasks";
import { getRunningTimer } from "@/server/services/timer";

/** Aba "Hoje" do painel do cliente: tarefas do dia, lembretes e rotina na mesma tela. */
export async function ClientDayPanel({ clientId }: { clientId: string }) {
  const actor = await requireActor();
  const now = new Date();
  const today = instantToLocalDate(now, APP_TIMEZONE);
  const dayStart = localDateTimeToInstant(today, "00:00", APP_TIMEZONE);
  const dayEnd = localDateTimeToInstant(addDays(today, 1), "00:00", APP_TIMEZONE);
  const [result, reminders, running, overview, assignees, quick, pendings, closingData, stats] = await Promise.all([
    listTasks(actor, { clientId, open: true, dueTo: dayEnd, sort: "due", pageSize: 100 }),
    listReminders(actor, clientId),
    getRunningTimer(actor),
    dayOverview(actor, dayStart, dayEnd),
    assignableUsers(actor, clientId),
    listQuickNotes(actor, clientId),
    listPendings(actor, { clientId }),
    getClosing(actor, clientId, currentCompetence()),
    focusStats(actor, now),
  ]);
  const checklists = await checklistsOf(result.rows.map((t) => t.id));
  const tasks: DayTask[] = result.rows.map((t) => {
    const status = t.status as TaskStatus;
    return {
      id: t.id,
      title: t.title,
      category: CATEGORY_LABEL[t.category as TaskCategory] ?? "",
      dueLabel: fmtDateTime(t.dueAt).slice(0, 16),
      overdue: isOverdue({ status, dueAt: t.dueAt }, now),
      waiting: status === "AGUARDANDO_CLIENTE" || status === "AGUARDANDO_TERCEIRO",
      statusLabel: STATUS_LABEL[status],
      priorityLabel: PRIORITY_LABEL[t.priority as Priority] ?? "",
      description: t.description ? (t.description.length > 120 ? `${t.description.slice(0, 117)}…` : t.description) : undefined,
      clientName: t.client?.tradeName ?? null,
      canDelete: actor.role !== "OPERADOR" || (t.createdById === actor.userId && t.origin === "MANUAL"),
      isRoutine: t.origin === "RECORRENTE",
      canTime: taskRights(actor, { status, assigneeId: t.assigneeId, reviewerId: t.reviewerId, createdById: t.createdById, origin: t.origin }).canTime,
      runningSince: running?.taskId === t.id ? running.startedAt : null,
      checklist: (checklists.get(t.id) ?? []).map((c) => ({ id: c.id, label: c.label, required: c.required, done: c.done })),
    };
  });
  const late = tasks.filter((t) => t.overdue);
  const todays = tasks.filter((t) => !t.overdue);
  const runningHere = tasks.find((t) => t.runningSince);
  const firstToDo = tasks.find((t) => t.canTime && !t.waiting && !t.runningSince) ?? null;
  const withWork = overview.filter((o) => o.clientId);
  const idx = withWork.findIndex((o) => o.clientId === clientId);
  const next = withWork.length > 0 ? withWork[(idx + 1) % withWork.length] : null;
  const nextOther = next && next.clientId !== clientId ? next : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/hoje" className="btn-ghost btn-sm text-slate-600">
          <ArrowLeft aria-hidden className="h-4 w-4" /> Voltar para Hoje
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {runningHere ? (
            <span className="rounded-full bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-900">Rotina em andamento: {runningHere.title}</span>
          ) : (
            <StartRoutineButton taskId={firstToDo?.id ?? null} label={tasks.length > 0 ? "Iniciar rotina do cliente" : "Sem tarefas para iniciar"} />
          )}
          {nextOther && (
            <Link href={`/clientes/${nextOther.clientId}?aba=hoje`} className="btn-secondary">
              Próximo: {nextOther.name} <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>

      <ActionForm action={quickClientTaskAction.bind(null, clientId)} className="card grid gap-3 p-4 md:grid-cols-[1fr_11rem_10rem_auto]" resetOnSuccess>
        <div>
          <label htmlFor="qt-title" className="label">Nova tarefa para este cliente</label>
          <input id="qt-title" name="title" required className="input" placeholder="Ex.: Conciliar o extrato do Itaú" />
        </div>
        <div>
          <label htmlFor="qt-cat" className="label">Tipo</label>
          <select id="qt-cat" name="category" className="input" defaultValue="OUTRAS">
            {TASK_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="qt-due" className="label">Prazo</label>
          <input id="qt-due" name="dueDate" type="date" required className="input" defaultValue={today} />
        </div>
        <div className="flex items-end"><SubmitButton>Adicionar</SubmitButton></div>
      </ActionForm>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {tasks.length === 0 ? (
            <div className="card flex items-center gap-3 p-6 text-sm text-slate-600">
              <CheckCircle2 aria-hidden className="h-5 w-5 text-emerald-600" /> Tudo em dia com este cliente por hoje.
            </div>
          ) : (
            <>
              {late.length > 0 && (
                <section aria-label="Atrasadas">
                  <h3 className="mb-2 text-sm font-semibold text-red-700">Atrasadas ({late.length})</h3>
                  <ul className="space-y-2">
                    {late.map((t) => (
                      <DayTaskCard key={t.id} t={t} />
                    ))}
                  </ul>
                </section>
              )}
              {todays.length > 0 && (
                <section aria-label="Vencem hoje">
                  <h3 className="mb-2 text-sm font-semibold text-brand-900">Hoje ({todays.length})</h3>
                  <ul className="space-y-2">
                    {todays.map((t) => (
                      <DayTaskCard key={t.id} t={t} />
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
          <p className="text-xs text-slate-400">
            <Link href={`/tarefas?view=lista&clientId=${clientId}`} className="text-brand-700 hover:underline">
              Ver todas as tarefas deste cliente
            </Link>
          </p>
        </div>
        <div className="space-y-4">
        <section className="card p-4" aria-label="Foco neste cliente">
          <h3 className="mb-2 text-sm font-semibold text-brand-900">Foco neste cliente</h3>
          <Pomodoro
            tasks={tasks.map((t) => ({ id: t.id, title: t.title, client: t.clientName ?? null, overdue: t.overdue }))}
            running={running?.taskId ?? null}
            initialTaskId={firstToDo?.id ?? null}
            doneToday={stats.today.n}
          />
        </section>
        {pendings.rows.length > 0 && (
          <section className="card p-4" aria-label="Pendências do cliente">
            <h3 className="mb-2 text-sm font-semibold text-brand-900">Aguardando ({pendings.rows.length})</h3>
            <ul className="space-y-1.5 text-sm">
              {pendings.rows.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-2">
                  <Link href={`/tarefas/${p.task.id}`} className="min-w-0 truncate text-brand-700 hover:underline">{p.task.title}</Link>
                  <span className="shrink-0 text-xs text-slate-500">{p.type === "CLIENTE" ? "cliente" : "terceiro"}{p.followUpAt ? ` · ${fmtDateTime(p.followUpAt).slice(0, 10)}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card p-4" aria-label="Fechamento do mês">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-brand-900">Fechamento de {currentCompetence()}</h3>
            {closingData.closing && <span className="text-xs text-slate-500">{closingProgress(closingData.closing.items).pct}%</span>}
          </div>
          {closingData.closing ? (
            <ul className="space-y-1">
              {closingData.closing.items.map((i) => (
                <li key={i.id}>
                  <form action={toggleClosingItemAction.bind(null, i.id, !i.doneAt)}>
                    <button type="submit" className="flex w-full items-start gap-2 text-left text-sm hover:text-brand-900">
                      <span aria-hidden>{i.doneAt ? "☑" : "☐"}</span>
                      <span className={i.doneAt ? "text-slate-400 line-through" : ""}>{i.label}</span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <form action={startClosingAction.bind(null, clientId, currentCompetence())}>
              <button type="submit" className="btn-secondary btn-sm">Iniciar fechamento do mês</button>
            </form>
          )}
        </section>
        <ClientReminders
          clientId={clientId}
          today={today}
          assignees={assignees.map((u) => ({ id: u.id, name: u.name }))}
          me={actor.userId}
          reminders={reminders.map((r) => ({ id: r.id, text: r.text, done: r.done, taskId: r.taskId, requestId: r.requestId, dueOn: r.dueOn ? r.dueOn.toISOString().slice(0, 10) : null, createdLabel: fmtDateTime(r.createdAt).slice(0, 10) }))}
        />
          <QuickNotes clientId={clientId} notes={quick.map((n) => ({ id: n.id, content: n.content, createdLabel: fmtDateTime(n.createdAt).slice(0, 16), author: n.author }))} />
        </div>
      </div>
    </div>
  );
}
