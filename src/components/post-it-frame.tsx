"use client";

import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Post-it que abre em uma janela com a observação completa ao clicar. */
export function PostItFrame({ className, pinned, label, title, preview, full, actions, meta }: { className: string; pinned?: boolean; label: string; title: string; preview: ReactNode; full: ReactNode; actions?: ReactNode; meta?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <li className={`relative flex min-h-40 flex-col rounded-sm border p-4 shadow-md transition-transform hover:rotate-0 hover:shadow-lg ${className}`}>
      <button type="button" aria-label={`Abrir post-it: ${title}`} onClick={() => ref.current?.showModal()} className="absolute inset-0 z-10 cursor-pointer rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-700" />
      {pinned && <span aria-label="Fixada" className="absolute -top-2 right-3 z-20 text-lg drop-shadow">📌</span>}
      <span className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700/70">{label}</span>
      {preview}
      <span className="mt-auto pt-3 text-[11px] text-slate-700/60">{meta ? `${meta} · ` : ""}clique para abrir</span>
      <dialog
        ref={ref}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className={`m-auto w-[min(42rem,92vw)] max-w-none rounded-md border p-0 text-left shadow-2xl backdrop:bg-slate-900/50 ${className}`}
      >
        <div className="max-h-[85vh] overflow-auto p-6">
          <div className="mb-3 flex items-start justify-between gap-4">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700/70">{label}</span>
            <button type="button" aria-label="Fechar" onClick={() => ref.current?.close()} className="rounded p-1 text-slate-700 hover:bg-black/10"><X aria-hidden className="h-5 w-5" /></button>
          </div>
          <h2 className="mb-3 text-xl font-semibold text-slate-900">{title}</h2>
          <div className="text-[15px] text-slate-900">{full}</div>
          {meta && <p className="mt-4 text-xs text-slate-700/70">{meta}</p>}
          {actions && <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/10 pt-4">{actions}</div>}
        </div>
      </dialog>
    </li>
  );
}
