"use client";

import { useMemo, useState } from "react";
import { QUESTION_CATEGORIES, REQUEST_CATEGORIES, REQUEST_CHANNEL, REQUEST_KIND } from "@/domain/client-requests";

export interface LibQuestion { id: string; category: string; label: string; type: string; parentId: string | null; docOnYes: boolean; docLabel: string | null; kinds: string[] }
interface Picked { key: string; standardId?: string; label: string; type: string; required: boolean; parentKey: string | null; docOnYes: boolean; docLabel: string; saveToLibrary: boolean; category: string }

const TYPE_HELP: Record<string, string> = {
  VALOR: "Um lançamento do extrato que precisa ser identificado. O cliente responde na tabela do portal.",
  DOCUMENTO: "Um documento que o cliente vai enviar por e-mail e avisar pelo portal.",
  INFORMACAO: "Uma informação que a Rosan precisa e o cliente responde no portal.",
  GERAL: "Um aviso ou tarefa sem resposta pelo portal. A Rosan atualiza o andamento.",
};

export function RequestComposer({ action, library }: { action: (fd: FormData) => void | Promise<void>; library: LibQuestion[] }) {
  const [kind, setKind] = useState<keyof typeof REQUEST_KIND>("VALOR");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [custom, setCustom] = useState({ label: "", type: "TEXT", save: false, category: "Outras informações" });
  const usesQuestions = kind === "VALOR" || kind === "INFORMACAO" || kind === "DOCUMENTO";

  const byCat = useMemo(() => {
    const m = new Map<string, LibQuestion[]>();
    for (const q of library) if (q.kinds.length === 0 || q.kinds.includes(kind)) m.set(q.category, [...(m.get(q.category) ?? []), q]);
    return QUESTION_CATEGORIES.flatMap((c) => (m.has(c) ? [[c, m.get(c)!] as const] : []));
  }, [library, kind]);

  const isPicked = (id: string) => picked.some((p) => p.standardId === id);
  function toggle(q: LibQuestion) {
    setPicked((prev) => {
      if (prev.some((p) => p.standardId === q.id)) return prev.filter((p) => p.standardId !== q.id && p.parentKey !== `std:${q.id}`);
      const add: Picked[] = [];
      // pergunta condicionada puxa a pergunta-mãe junto
      if (q.parentId && !prev.some((p) => p.standardId === q.parentId)) {
        const parent = library.find((l) => l.id === q.parentId);
        if (parent) add.push({ key: `std:${parent.id}`, standardId: parent.id, label: parent.label, type: parent.type, required: true, parentKey: null, docOnYes: parent.docOnYes, docLabel: parent.docLabel ?? "Documento", saveToLibrary: false, category: parent.category });
      }
      add.push({ key: `std:${q.id}`, standardId: q.id, label: q.label, type: q.type, required: true, parentKey: q.parentId ? `std:${q.parentId}` : null, docOnYes: q.docOnYes, docLabel: q.docLabel ?? "Documento", saveToLibrary: false, category: q.category });
      return [...prev, ...add];
    });
  }
  function addCustom() {
    const label = custom.label.trim();
    if (label.length < 3) return;
    setPicked((p) => [...p, { key: `c:${Date.now()}`, label, type: custom.type, required: true, parentKey: null, docOnYes: false, docLabel: "Documento", saveToLibrary: custom.save, category: custom.category }]);
    setCustom({ label: "", type: "TEXT", save: false, category: custom.category });
  }

  const payload = JSON.stringify(
    picked.map((p) => ({ standardId: p.standardId, label: p.standardId ? undefined : p.label, type: p.type, required: p.required, docOnYes: p.docOnYes, docLabel: p.docLabel, parentIndex: p.parentKey ? picked.findIndex((x) => x.key === p.parentKey) : null, saveToLibrary: p.saveToLibrary, category: p.category })).map((q) => ({ ...q, parentIndex: q.parentIndex === -1 ? null : q.parentIndex })),
  );

  return (
    <form action={action} className="space-y-4">
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-brand-900">O que você precisa do cliente?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {Object.entries(REQUEST_KIND).map(([k, v]) => (
            <label key={k} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${kind === k ? "border-brand-900 bg-brand-900 text-white" : "border-hair bg-white text-slate-700"}`}>
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => { setKind(k as keyof typeof REQUEST_KIND); setPicked([]); }} className="sr-only" />{v}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">{TYPE_HELP[kind]}</p>
      </fieldset>

      <div className="grid gap-3 md:grid-cols-2">
        {kind === "VALOR" && (
          <>
            <label className="text-sm">Data do lançamento<input name="occurredOn" type="date" required className="input mt-1" /></label>
            <label className="text-sm">Valor (R$)<input name="amount" inputMode="decimal" required placeholder="1.250,00" className="input mt-1" /></label>
            <label className="text-sm">Banco<input name="bank" maxLength={80} className="input mt-1" placeholder="Ex.: Itaú" /></label>
          </>
        )}
        <label className="text-sm">{kind === "VALOR" ? "Título (opcional, é gerado do valor e da data)" : "Título"}<input name="title" required={kind !== "VALOR"} minLength={3} maxLength={200} className="input mt-1" placeholder={kind === "DOCUMENTO" ? "Ex.: Extrato de outubro" : ""} /></label>
        <label className="text-sm md:col-span-2">Descrição<textarea name="description" required={kind !== "VALOR"} rows={2} maxLength={4000} className="input mt-1" placeholder={kind === "VALOR" ? "Opcional. Se vazio, o cliente vê um texto padrão." : ""} /></label>
        <label className="text-sm md:col-span-2">Orientação: o que o cliente precisa fazer<textarea name="orientation" rows={2} maxLength={1000} className="input mt-1" /></label>
        <label className="text-sm">Categoria<select name="category" className="input mt-1"><option value="">—</option>{REQUEST_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">Prazo (opcional)<input name="dueOn" type="date" className="input mt-1" /></label>
        <input type="hidden" name="channel" value={Object.keys(REQUEST_CHANNEL)[1]} />
      </div>

      {usesQuestions && (
        <div className="rounded-xl border border-hair p-4">
          <p className="text-sm font-medium text-brand-900">Perguntas para o cliente{kind === "DOCUMENTO" ? " (opcional)" : ""}</p>
          <p className="mb-3 text-xs text-slate-500">Marque as perguntas da biblioteca. O formulário do cliente é montado com elas, na ordem em que você marcar.</p>
          <div className="space-y-3">
            {byCat.map(([cat, qs]) => (
              <div key={cat}>
                <p className="text-xs font-semibold text-slate-500">{cat}</p>
                <ul className="mt-1 space-y-1">
                  {qs.map((q) => (
                    <li key={q.id}><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={isPicked(q.id)} onChange={() => toggle(q)} /><span>{q.label}{q.type === "YES_NO" && <span className="text-xs text-slate-400"> · sim ou não</span>}{q.parentId && <span className="text-xs text-slate-400"> · só se a anterior for Sim</span>}</span></label></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {picked.length > 0 && (
            <div className="mt-4 rounded-lg bg-slate-50 p-3">
              <p className="mb-1 text-xs font-semibold text-slate-500">Formulário do cliente ({picked.length})</p>
              <ol className="space-y-1.5 text-sm">
                {picked.map((p, i) => (
                  <li key={p.key} className="flex flex-wrap items-center gap-2">
                    <span className={p.parentKey ? "ml-5" : ""}>{i + 1}. {p.label}</span>
                    <label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={p.required} onChange={(e) => setPicked((l) => l.map((x) => (x.key === p.key ? { ...x, required: e.target.checked } : x)))} />obrigatória</label>
                    {!p.standardId && p.saveToLibrary && <span className="text-xs text-emerald-700">será salva na biblioteca</span>}
                    <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => setPicked((l) => l.filter((x) => x.key !== p.key && x.parentKey !== p.key))}>remover</button>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="mt-4 grid gap-2 border-t border-hair pt-3 sm:grid-cols-[1fr_9rem_auto]">
            <input value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} className="input" placeholder="Pergunta personalizada" aria-label="Pergunta personalizada" maxLength={300} />
            <select value={custom.type} onChange={(e) => setCustom({ ...custom, type: e.target.value })} className="input" aria-label="Tipo da pergunta"><option value="TEXT">Resposta livre</option><option value="YES_NO">Sim ou não</option></select>
            <button type="button" className="btn-secondary btn-sm" onClick={addCustom}>Adicionar</button>
            <label className="flex items-center gap-2 text-xs text-slate-600 sm:col-span-2"><input type="checkbox" checked={custom.save} onChange={(e) => setCustom({ ...custom, save: e.target.checked })} />Criar pergunta padrão (salvar na biblioteca para reutilizar)</label>
            {custom.save && <select value={custom.category} onChange={(e) => setCustom({ ...custom, category: e.target.value })} className="input" aria-label="Categoria"> {QUESTION_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}
          </div>
        </div>
      )}

      <input type="hidden" name="questions" value={payload} />
      <button className="btn-primary btn-sm">Salvar como rascunho</button>
    </form>
  );
}
