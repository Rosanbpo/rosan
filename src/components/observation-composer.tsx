"use client";

import { NOTE_TONE, NOTE_TONES } from "@/domain/client-note-tone";
import { quickClientNoteAction } from "@/app/actions/client-notes";
import { POSTIT } from "./client-notes-panel";
import { ActionForm, SubmitButton } from "./ui/action-form";

/** Bloco de notas grande: escreve, escolhe a cor, salva e vira post-it na hora. */
export function ObservationComposer({ clientId }: { clientId: string }) {
  return (
    <ActionForm action={quickClientNoteAction.bind(null, clientId)} resetOnSuccess className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <label htmlFor="obs-content" className="mb-2 block text-sm font-medium text-slate-700">Bloco de notas</label>
      <textarea
        id="obs-content"
        name="content"
        required
        rows={9}
        className="w-full resize-y rounded-lg border border-slate-200 bg-[#fffdf3] p-4 text-[15px] leading-relaxed text-slate-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
        placeholder={"Escreva livremente: combinados, preferências, cuidados, o que nunca fazer…\\nA primeira linha vira o título do post-it. Use **negrito** e “- ” para listas."}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Cor do post-it</legend>
          {NOTE_TONES.map((t) => (
            <label key={t} title={NOTE_TONE[t].label} className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium text-slate-800 has-[:checked]:ring-2 has-[:checked]:ring-brand-700 ${POSTIT[t]}`}>
              <input type="radio" name="tone" value={t} defaultChecked={t === "INFO"} className="sr-only" />
              <span aria-hidden>{NOTE_TONE[t].emoji}</span>{NOTE_TONE[t].label}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="pinned" /> 📌 Fixar no Resumo</label>
        <div className="ml-auto"><SubmitButton pendingText="Salvando…">Salvar post-it</SubmitButton></div>
      </div>
    </ActionForm>
  );
}
