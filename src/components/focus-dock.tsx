"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { NotebookPen, Pause, Play, Square, Timer } from "lucide-react";
import { recordFocusAction } from "@/app/actions/timer";

/**
 * Barra de foco (Pomodoro) flutuante e global: continua ao navegar entre telas e abas.
 * Foco não é conclusão de tarefa: terminar o tempo só registra a sessão. Nunca inicia o próximo sozinho.
 */
const KEY = "rosan-dock-v1";
export const FOCUS_EVENT = "rosan:focus-start";

export interface FocusStart { taskId: string | null; title: string; clientName?: string | null; minutes: number; record: boolean }
interface Saved extends FocusStart { startedAt: number; totalMs: number; pausedAt: number | null; pausedMs: number; ended: boolean }

export function startFocus(f: FocusStart) {
  window.dispatchEvent(new CustomEvent<FocusStart>(FOCUS_EVENT, { detail: f }));
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function FocusDock() {
  const [s, setS] = useState<Saved | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const save = useCallback((v: Saved | null) => {
    setS(v);
    try {
      if (v) localStorage.setItem(KEY, JSON.stringify(v));
      else localStorage.removeItem(KEY);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setS(JSON.parse(raw) as Saved);
    } catch {}
    const onStart = (e: Event) => {
      const d = (e as CustomEvent<FocusStart>).detail;
      const minutes = Math.min(180, Math.max(1, Math.round(d.minutes || 25)));
      save({ ...d, minutes, startedAt: Date.now(), totalMs: minutes * 60000, pausedAt: null, pausedMs: 0, ended: false });
    };
    window.addEventListener(FOCUS_EVENT, onStart);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setS(e.newValue ? (JSON.parse(e.newValue) as Saved) : null); };
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener(FOCUS_EVENT, onStart); window.removeEventListener("storage", onStorage); };
  }, [save]);

  useEffect(() => {
    if (!s || s.ended) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [s]);

  const elapsed = s ? (s.pausedAt ?? now) - s.startedAt - s.pausedMs : 0;
  const remaining = s ? s.totalMs - elapsed : 0;

  // tempo acabou: avisa (sem iniciar outro) e fica esperando "Concluir foco"
  useEffect(() => {
    if (!s || s.ended || s.pausedAt || remaining > 0) return;
    save({ ...s, ended: true });
    if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("Foco concluído. Hora de uma pausa.");
  }, [remaining, s, save]);

  if (!s) return null;
  const secondsDone = Math.min(s.totalMs, Math.max(0, elapsed)) / 1000;

  function finish(completed: boolean) {
    if (!s) return;
    if (s.record && secondsDone >= 60) void recordFocusAction({ taskId: s.taskId, startedAt: s.startedAt, seconds: secondsDone, plannedMinutes: s.minutes, completed, tiny: false });
    save(null);
  }

  // Tempo acabou e a tarefa segue aberta: registra esta sessão e começa outra na mesma tarefa, só quando a pessoa pedir.
  function again() {
    if (!s) return;
    if (s.record && secondsDone >= 60) void recordFocusAction({ taskId: s.taskId, startedAt: s.startedAt, seconds: secondsDone, plannedMinutes: s.minutes, completed: true, tiny: false });
    save({ ...s, startedAt: Date.now(), totalMs: s.minutes * 60000, pausedAt: null, pausedMs: 0, ended: false });
  }

  return (
    <div role="region" aria-label="Foco em andamento" className="fixed right-3 bottom-20 z-50 flex max-w-[calc(100vw-1.5rem)] items-center gap-3 rounded-2xl border border-brand-900/20 bg-white px-3.5 py-2.5 shadow-xl lg:bottom-5">
      <Timer aria-hidden className={`h-5 w-5 shrink-0 ${s.ended ? "text-emerald-600" : "text-brand-900"}`} />
      <div className="min-w-0">
        <p className="max-w-[14rem] truncate text-xs text-slate-500">{s.title}{s.clientName ? ` · ${s.clientName}` : ""}</p>
        <p className="font-mono text-lg leading-tight font-semibold text-brand-900" aria-live="off">{s.ended ? "Tempo concluído" : mmss(remaining)}{s.pausedAt && !s.ended ? " · pausado" : ""}</p>
      </div>
      {s.taskId && (
        <Link href={`/tarefas/${s.taskId}?aba=notas`} prefetch={false} className="btn-secondary btn-sm" title="Abre a tarefa na aba de notas do cliente, sem parar o foco.">
          <NotebookPen aria-hidden className="h-3.5 w-3.5" /> Notas
        </Link>
      )}
      {!s.ended && (
        s.pausedAt ? (
          <button type="button" className="btn-secondary btn-sm" onClick={() => save({ ...s, pausedMs: s.pausedMs + (Date.now() - s.pausedAt!), pausedAt: null })}><Play aria-hidden className="h-3.5 w-3.5" /> Retomar</button>
        ) : (
          <button type="button" className="btn-secondary btn-sm" onClick={() => save({ ...s, pausedAt: Date.now() })}><Pause aria-hidden className="h-3.5 w-3.5" /> Pausar</button>
        )
      )}
      {s.ended && <button type="button" className="btn-primary btn-sm" onClick={again} title="Registra este foco e começa outro na mesma tarefa."><Play aria-hidden className="h-3.5 w-3.5" /> Focar de novo</button>}
      <button type="button" className={s.ended ? "btn-secondary btn-sm" : "btn-primary btn-sm"} onClick={() => finish(s.ended)} title="Encerra o foco. Não conclui a tarefa."><Square aria-hidden className="h-3.5 w-3.5" /> Concluir foco</button>
    </div>
  );
}
