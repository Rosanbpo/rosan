"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2, Send, Trash2 } from "lucide-react";
import { Dialog } from "./dialog";
import { addReminderAction, deleteReminderAction, reminderToRequestAction, reminderToTaskAction, toggleReminderAction } from "@/app/actions/reminders";
import { cx } from "@/lib/ui";

export interface ReminderView {
  id: string;
  text: string;
  done: boolean;
  taskId: string | null;
  requestId?: string | null;
  /** AAAA-MM-DD ou nada. */
  dueOn: string | null;
  createdLabel: string;
}

export interface Assignee { id: string; name: string }

/** "Virar tarefa": título, descrição, data, hora, prioridade e responsável. O vínculo com o lembrete é mantido. */
function ToTask({ id, text, today, assignees, me }: { id: string; text: string; today: string; assignees: Assignee[]; me: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(reminderToTaskAction.bind(null, id), null);
  useEffect(() => {
    if (state?.ok) {
      setOpen(false);
      router.refresh();
    }
  }, [state?.at, state?.ok, router]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost btn-sm text-brand-700" title="Criar uma tarefa a partir deste lembrete">
        <CalendarPlus aria-hidden className="h-3.5 w-3.5" /> Virar tarefa
      </button>
      {open && (
        <Dialog title="Transformar em tarefa" onClose={() => setOpen(false)} wide>
          <form action={action} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">Título<input name="title" required maxLength={140} defaultValue={text.length > 140 ? `${text.slice(0, 137)}…` : text} className="input mt-1" /></label>
            <label className="text-sm sm:col-span-2">Descrição<textarea name="description" rows={2} maxLength={5000} defaultValue={text.length > 140 ? text : ""} className="input mt-1" /></label>
            <label className="text-sm">Data<input name="dueDate" type="date" required defaultValue={today} className="input mt-1" /></label>
            <label className="text-sm">Hora<input name="dueTime" type="time" defaultValue="18:00" className="input mt-1" /></label>
            <label className="text-sm">Prioridade<select name="priority" defaultValue="NORMAL" className="input mt-1"><option value="BAIXA">Baixa</option><option value="NORMAL">Normal</option><option value="ALTA">Alta</option><option value="URGENTE">Urgente</option></select></label>
            <label className="text-sm">Responsável<select name="assigneeId" defaultValue={me} className="input mt-1">{assignees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            {state?.error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{state.error}</p>}
            <p className="text-xs text-slate-500 sm:col-span-2">O lembrete fica concluído e aponta para a tarefa criada.</p>
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>Cancelar</button><button type="submit" className="btn-primary btn-sm" disabled={pending}>{pending && <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />} Criar tarefa</button></div>
          </form>
        </Dialog>
      )}
    </>
  );
}

/** "Pedir ao cliente": cria um rascunho de pendência (nada é publicado nem enviado). */
function ToRequest({ id, text }: { id: string; text: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(reminderToRequestAction.bind(null, id), null);
  useEffect(() => {
    if (state?.ok) {
      setOpen(false);
      router.refresh();
    }
  }, [state?.at, state?.ok, router]);
  return (
    <>
      <button type="button" className="btn-ghost btn-sm text-brand-700" title="Criar um rascunho de pendência para o cliente (nada é enviado)" onClick={() => setOpen(true)}><Send aria-hidden className="h-3.5 w-3.5" /> Pedir ao cliente</button>
      {open && (
        <Dialog title="Pedir ao cliente" onClose={() => setOpen(false)} wide>
          <form action={action} className="grid gap-3">
            <label className="text-sm">O que você precisa?<select name="kind" defaultValue="DOCUMENTO" className="input mt-1"><option value="DOCUMENTO">Um documento (o cliente envia por e-mail)</option><option value="GERAL">Outra solicitação</option></select></label>
            <label className="text-sm">Título<input name="title" required maxLength={200} defaultValue={text.length > 80 ? `${text.slice(0, 77)}…` : text} className="input mt-1" /></label>
            <label className="text-sm">Descrição para o cliente<textarea name="description" required rows={3} maxLength={4000} defaultValue={text} className="input mt-1" /></label>
            {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
            <p className="text-xs text-slate-500">Vira rascunho na aba Pendências. O cliente só vê e recebe e-mail quando você publicar. Para pedir respostas por pergunta, abra o rascunho e ajuste lá.</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>Cancelar</button><button type="submit" className="btn-primary btn-sm" disabled={pending}>{pending && <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />} Criar rascunho</button></div>
          </form>
        </Dialog>
      )}
    </>
  );
}

function Row({ r, today, assignees, me }: { r: ReminderView; today: string; assignees: Assignee[]; me: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <li className="flex items-start gap-2.5 py-2">
      <input
        type="checkbox"
        aria-label={`Marcar “${r.text}” como feito`}
        className="mt-1 h-4 w-4"
        checked={r.done}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            await toggleReminderAction(r.id, e.target.checked);
            router.refresh();
          })
        }
      />
      <div className="min-w-0 flex-1">
        <p className={cx("text-sm break-words whitespace-pre-wrap", r.done ? "text-slate-400 line-through" : "text-slate-800")}>{r.text}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
          <span>{r.createdLabel}</span>
          {r.dueOn && !r.done && (
            <span className={cx("rounded-full px-2 py-0.5 font-medium", r.dueOn < today ? "bg-red-50 text-red-700" : r.dueOn === today ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600")}>
              {r.dueOn < today ? "Vencido" : r.dueOn === today ? "Hoje" : "Para"} {r.dueOn.split("-").reverse().join("/")}
            </span>
          )}
          {r.requestId && <span className="text-slate-500">virou pedido ao cliente</span>}
          {r.taskId && (
            <Link href={`/tarefas/${r.taskId}`} className="text-brand-700 hover:underline">
              virou tarefa →
            </Link>
          )}
        </div>
      </div>
      {!r.done && !r.taskId && <ToTask id={r.id} text={r.text} today={today} assignees={assignees} me={me} />}
      {!r.done && !r.taskId && !r.requestId && <ToRequest id={r.id} text={r.text} />}
      <button
        type="button"
        aria-label="Excluir lembrete"
        title="Excluir lembrete"
        disabled={pending}
        className="btn-ghost btn-sm text-slate-300 hover:text-red-600"
        onClick={() =>
          start(async () => {
            if (!window.confirm("Excluir este lembrete?")) return;
            await deleteReminderAction(r.id);
            router.refresh();
          })
        }
      >
        <Trash2 aria-hidden className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}

export function ClientReminders({ clientId, reminders, today, assignees, me }: { clientId: string; reminders: ReminderView[]; today: string; assignees: Assignee[]; me: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(addReminderAction.bind(null, clientId), null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state?.at, state?.ok, router]);
  const open = reminders.filter((r) => !r.done);
  const closed = reminders.filter((r) => r.done);
  return (
    <section className="card p-4" aria-label="Lembretes do cliente">
      <h3 className="text-[15px] font-semibold text-brand-900">📌 Lembretes</h3>
      <p className="mt-0.5 text-xs text-slate-500">Anote o que pedir ao cliente ou fazer depois. Ficam aqui até você resolver ou excluir, mesmo depois do dia. Para algo que o cliente precisa ver, use Pendências do cliente.</p>
      <form ref={formRef} action={action} className="mt-3 flex gap-2">
        <label htmlFor={`rem-${clientId}`} className="sr-only">
          Novo lembrete
        </label>
        <input id={`rem-${clientId}`} name="text" required maxLength={500} className="input" placeholder="Ex.: pedir extrato do Itaú" autoComplete="off" />
        <label htmlFor={`rem-due-new-${clientId}`} className="sr-only">Data do lembrete (opcional)</label>
        <input id={`rem-due-new-${clientId}`} name="dueOn" type="date" className="input w-40 shrink-0" title="Data (opcional)" />
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : "Salvar"}
        </button>
      </form>
      {state?.error && (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {state.error}
        </p>
      )}
      {open.length === 0 && closed.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">Nenhum lembrete por aqui ainda.</p>
      ) : (
        <>
          {([["Vencidos", open.filter((r) => r.dueOn && r.dueOn < today)], ["Para hoje", open.filter((r) => r.dueOn === today)], ["Futuros e sem data", open.filter((r) => !r.dueOn || r.dueOn > today)]] as const).map(([label, rows]) => rows.length > 0 && (
            <div key={label} className="mt-3">
              <p className={cx("text-xs font-medium", label === "Vencidos" ? "text-red-700" : "text-slate-500")}>{label} ({rows.length})</p>
              <ul className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <Row key={r.id} r={r} today={today} assignees={assignees} me={me} />
                ))}
              </ul>
            </div>
          ))}
          {closed.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-medium text-slate-500 select-none">Feitos ({closed.length})</summary>
              <ul className="mt-1 divide-y divide-slate-100">
                {closed.map((r) => (
                  <Row key={r.id} r={r} today={today} assignees={assignees} me={me} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
