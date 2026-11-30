"use client";

import { useState } from "react";
import { NOTE_TONE, NOTE_TONES } from "@/domain/client-note-tone";
import { quickClientNoteAction } from "@/app/actions/client-notes";
import { POSTIT } from "./client-notes-panel";
import { RichNoteEditor } from "./rich-note-editor";
import { ActionForm, SubmitButton } from "./ui/action-form";

/** Bloco de notas grande: escreve, escolhe a cor, salva e vira post-it na hora. */
export function ObservationComposer({ clientId }: { clientId: string }) {
  const [reset, setReset] = useState(0);
  return (
    <ActionForm action={quickClientNoteAction.bind(null, clientId)} resetOnSuccess onSuccess={() => setReset((r) => r + 1)} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="mb-2 text-sm font-medium text-slate-700">Bloco de notas</p>
      <RichNoteEditor key={reset} name="content" label="Bloco de notas" rows={8} placeholder={"Escreva livremente: combinados, preferências, cuidados, o que nunca fazer…\nA primeira linha vira o título do post-it."} />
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
