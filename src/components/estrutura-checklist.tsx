"use client";

import { useEffect, useState } from "react";

/** Checklist de acompanhamento: o progresso fica salvo neste navegador (não altera o POP). */
export function InteractiveChecklist({ storageKey, items }: { storageKey: string; items: Array<{ text: string; detail?: string }> }) {
  const [done, setDone] = useState<Record<number, boolean>>({});
  useEffect(() => {
    try { const raw = localStorage.getItem(storageKey); if (raw) setDone(JSON.parse(raw) as Record<number, boolean>); } catch { /* sem armazenamento */ }
  }, [storageKey]);
  const toggle = (i: number) => {
    const next = { ...done, [i]: !done[i] };
    setDone(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* ignora */ }
  };
  const count = items.filter((_, i) => done[i]).length;
  const pct = items.length ? Math.round((count / items.length) * 100) : 0;
  const reset = () => { setDone({}); try { localStorage.removeItem(storageKey); } catch { /* ignora */ } };
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do checklist" className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} /></div>
        <span className="text-xs tabular-nums text-slate-500">{count}/{items.length}</span>
        {count > 0 && <button type="button" onClick={reset} className="text-xs text-brand-700 hover:underline">Limpar</button>}
      </div>
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-50">
              <input type="checkbox" checked={!!done[i]} onChange={() => toggle(i)} className="mt-1 h-4 w-4 accent-[#8a6a4f]" />
              <span className={done[i] ? "text-sm text-slate-400 line-through" : "text-sm text-slate-800"}>{it.text}{it.detail && <span className="block text-xs text-slate-500">{it.detail}</span>}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-400">O progresso fica salvo só neste navegador e não altera o POP.</p>
    </div>
  );
}
