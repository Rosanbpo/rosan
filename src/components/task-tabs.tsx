"use client";

import { useState } from "react";

type Tab = { id: string; label: string; badge?: string; content: React.ReactNode };

/** Abas da tarefa. Todo o conteúdo fica montado (só escondido), para não perder o que foi digitado ao trocar de aba. */
export function TaskTabs({ tabs, initial }: { tabs: Tab[]; initial?: string }) {
  const [active, setActive] = useState(tabs.some((t) => t.id === initial) ? initial : tabs[0]?.id);
  return (
    <div>
      <div role="tablist" aria-label="Seções da tarefa" className="mb-4 flex gap-1 overflow-x-auto border-b border-[var(--color-hair)]">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={on}
              aria-controls={`panel-${t.id}`}
              onClick={() => setActive(t.id)}
              className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors ${on ? "border-[#b8975a] text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              {t.label}
              {t.badge && <span className="rounded-full bg-slate-200/70 px-1.5 text-xs tabular-nums text-slate-600">{t.badge}</span>}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={t.id !== active}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
