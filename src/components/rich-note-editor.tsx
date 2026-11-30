"use client";

import { useEffect, useRef, useState } from "react";
import { Bold, List, ListOrdered, RemoveFormatting } from "lucide-react";

const TEXT_COLORS = [
  { name: "Vermelho", v: "#b91c1c" },
  { name: "Laranja", v: "#c2410c" },
  { name: "Verde", v: "#15803d" },
  { name: "Azul", v: "#1d4ed8" },
  { name: "Roxo", v: "#7e22ce" },
  { name: "Padrão", v: "#0f172a" },
];
const MARKS = [
  { name: "Amarelo", v: "#fde047" },
  { name: "Verde", v: "#86efac" },
  { name: "Azul", v: "#93c5fd" },
  { name: "Rosa", v: "#f9a8d4" },
  { name: "Laranja", v: "#fdba74" },
  { name: "Sem grifo", v: "transparent" },
];

/** Estilo do texto formatado (também usado para exibir o post-it). */
export const NOTE_PROSE = "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_p]:min-h-[1.4em] [&_strong]:font-semibold break-words";

function run(cmd: string, value?: string) {
  document.execCommand("styleWithCSS", false, "true");
  document.execCommand(cmd, false, value);
}

/** Editor de texto simples com negrito, listas, cor da letra e grifo. Envia o HTML no campo `name`. */
export function RichNoteEditor({ name, defaultValue = "", rows = 9, placeholder, label }: { name: string; defaultValue?: string; rows?: number; placeholder?: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(defaultValue);
  const [empty, setEmpty] = useState(!defaultValue.replace(/<[^>]*>/g, "").trim());

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = defaultValue;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sync() {
    const el = ref.current;
    if (!el) return;
    const text = (el.innerText ?? "").trim();
    setEmpty(text.length === 0);
    setHtml(text.length === 0 ? "" : el.innerHTML);
  }
  const btn = "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 hover:bg-slate-50";
  const keep = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div>
      <div role="toolbar" aria-label="Formatação do texto" className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex gap-1">
          <button type="button" className={btn} title="Negrito (Ctrl+B)" aria-label="Negrito" onMouseDown={keep} onClick={() => { run("bold"); sync(); }}><Bold aria-hidden className="h-4 w-4" /></button>
          <button type="button" className={btn} title="Lista com marcadores" aria-label="Lista com marcadores" onMouseDown={keep} onClick={() => { run("insertUnorderedList"); sync(); }}><List aria-hidden className="h-4 w-4" /></button>
          <button type="button" className={btn} title="Lista numerada" aria-label="Lista numerada" onMouseDown={keep} onClick={() => { run("insertOrderedList"); sync(); }}><ListOrdered aria-hidden className="h-4 w-4" /></button>
          <button type="button" className={btn} title="Limpar formatação" aria-label="Limpar formatação" onMouseDown={keep} onClick={() => { run("removeFormat"); sync(); }}><RemoveFormatting aria-hidden className="h-4 w-4" /></button>
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Cor da letra">
          <span className="mr-1 text-xs font-semibold text-slate-600">A</span>
          {TEXT_COLORS.map((c) => (
            <button key={c.v} type="button" title={`Letra ${c.name.toLowerCase()}`} aria-label={`Letra ${c.name.toLowerCase()}`} onMouseDown={keep} onClick={() => { run("foreColor", c.v); sync(); }} className="h-6 w-6 rounded-full border border-slate-300" style={{ backgroundColor: c.v }} />
          ))}
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Grifar com cor">
          <span className="mr-1 rounded bg-yellow-200 px-1 text-xs font-semibold text-slate-700">Grifar</span>
          {MARKS.map((c) => (
            <button key={c.v} type="button" title={c.v === "transparent" ? "Tirar o grifo" : `Grifar de ${c.name.toLowerCase()}`} aria-label={c.v === "transparent" ? "Tirar o grifo" : `Grifar de ${c.name.toLowerCase()}`} onMouseDown={keep} onClick={() => { run("hiliteColor", c.v); sync(); }} className={`h-6 w-6 rounded-md border border-slate-300 ${c.v === "transparent" ? "bg-white text-[10px] leading-none text-slate-500" : ""}`} style={c.v === "transparent" ? undefined : { backgroundColor: c.v }}>{c.v === "transparent" ? "✕" : null}</button>
          ))}
        </div>
      </div>
      <div className="relative">
        {empty && placeholder && <p aria-hidden className="pointer-events-none absolute left-4 top-4 right-4 whitespace-pre-line text-[15px] text-slate-400">{placeholder}</p>}
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-label={label ?? "Texto"}
          contentEditable
          suppressContentEditableWarning
          onInput={sync}
          onBlur={sync}
          onPaste={(e) => {
            e.preventDefault();
            document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
          }}
          style={{ minHeight: `${rows * 1.6}rem` }}
          className={`w-full overflow-auto rounded-lg border border-slate-200 bg-[#fffdf3] p-4 text-[15px] leading-relaxed text-slate-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 ${NOTE_PROSE}`}
        />
      </div>
      <input type="hidden" name={name} value={html} />
    </div>
  );
}
