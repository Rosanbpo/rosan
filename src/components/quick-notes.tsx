"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellPlus, ListPlus, Loader2, Trash2 } from "lucide-react";
import { addQuickNoteAction, deleteQuickNoteAction, quickNoteToReminderAction, quickNoteToTaskAction, saveQuickNoteAction } from "@/app/actions/quick-notes";
import { Dialog } from "./dialog";

export interface QuickNoteView { id: string; content: string; createdLabel: string; author: string | null }

/** Observações internas e rápidas do cliente. Salvam sozinhas e nunca aparecem no portal. */
function NoteRow({ n }: { n: QuickNoteView }) {
  const router = useRouter();
  const [text, setText] = useState(n.content);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const last = useRef(n.content);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function save(v: string) {
    if (v.trim().length < 2 || v === last.current) return;
    last.current = v;
    setState("saving");
    void saveQuickNoteAction(n.id, v).then((r) => setState(r?.ok ? "saved" : "error"));
  }
  function onChange(v: string) {
    setText(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(v), 900);
  }
  return (
    <li className="rounded-xl border border-hair bg-white p-3">
      <textarea value={text} onChange={(e) => onChange(e.target.value)} onBlur={() => save(text)} rows={Math.min(12, Math.max(3, text.split("\n").length + 1))} maxLength={4000} className="input w-full resize-y" aria-label="Observação" />
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>{n.createdLabel}{n.author ? ` · ${n.author}` : ""} · {state === "saving" ? "salvando…" : state === "saved" ? "salvo" : state === "error" ? "não foi possível salvar" : "salva automaticamente"}</span>
        <span className="flex items-center gap-1">
          <button type="button" className="btn-ghost btn-sm text-brand-700" disabled={pending} title="Criar uma tarefa de hoje com este texto" onClick={() => start(async () => { await quickNoteToTaskAction(n.id); router.refresh(); })}><ListPlus aria-hidden className="h-3.5 w-3.5" /> Virar tarefa</button>
          <button type="button" className="btn-ghost btn-sm text-brand-700" disabled={pending} title="Criar um lembrete com este texto" onClick={() => start(async () => { await quickNoteToReminderAction(n.id); router.refresh(); })}><BellPlus aria-hidden className="h-3.5 w-3.5" /> Virar lembrete</button>
          <button type="button" aria-label="Excluir observação" className="btn-ghost btn-sm text-slate-300 hover:text-red-600" onClick={() => setConfirm(true)}><Trash2 aria-hidden className="h-3.5 w-3.5" /></button>
        </span>
      </div>
      {confirm && (
        <Dialog title="Excluir esta observação?" onClose={() => setConfirm(false)}>
          <p className="text-sm text-slate-600">A observação some da lista. Esta ação não pode ser desfeita.</p>
          <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-secondary btn-sm" onClick={() => setConfirm(false)}>Voltar</button><button type="button" className="btn-primary btn-sm !bg-red-700" disabled={pending} onClick={() => start(async () => { await deleteQuickNoteAction(n.id); router.refresh(); })}>Excluir</button></div>
        </Dialog>
      )}
    </li>
  );
}

export function QuickNotes({ clientId, notes }: { clientId: string; notes: QuickNoteView[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function add() {
    start(async () => {
      const r = await addQuickNoteAction(clientId, text);
      if (r?.ok) { setText(""); setErr(null); router.refresh(); } else setErr(r?.error ?? "Não foi possível salvar.");
    });
  }
  return (
    <section className="card p-5" aria-label="Bloco de notas do cliente">
      <h3 className="text-[17px] font-medium text-brand-900">Bloco de notas</h3>
      <p className="mt-0.5 text-xs text-slate-500">Anote enquanto faz a rotina. Depois transforme em tarefa ou lembrete, ou deixe aqui para a próxima vez. Só a equipe vê; nada vai para o portal.</p>
      <div className="mt-3 space-y-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={4000} className="input min-h-32 w-full" placeholder="Escreva aqui o que for aparecendo neste cliente…" aria-label="Nova anotação" onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && text.trim().length > 1) add(); }} />
        <div className="flex items-center justify-between"><span className="text-xs text-slate-500">Ctrl+Enter também salva.</span><button type="button" className="btn-primary btn-sm" disabled={pending || text.trim().length < 2} onClick={add}>{pending && <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />} Guardar anotação</button></div>
        {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
      </div>
      {notes.length === 0 ? <p className="mt-4 text-sm text-slate-400">Nenhuma anotação por aqui ainda.</p> : <ul className="mt-3 space-y-2">{notes.map((n) => <NoteRow key={n.id} n={n} />)}</ul>}
    </section>
  );
}
