"use client";

import { useState } from "react";
import { ListPlus } from "lucide-react";
import { Dialog } from "./dialog";

/** Janela pequena para transformar um acordo em tarefa, sem sair da ata. */
export function AgreementTaskDialog({ action, agreement, assignees, me, today }: { action: (fd: FormData) => void | Promise<void>; agreement: string; assignees: Array<{ id: string; name: string }>; me: string; today: string }) {
  const [open, setOpen] = useState(false);
  const [owner, setOwner] = useState<"ROSAN" | "CLIENTE">("ROSAN");
  return (
    <>
      <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(true)}><ListPlus aria-hidden className="h-3.5 w-3.5" /> Criar tarefa</button>
      {open && (
        <Dialog title="Criar tarefa a partir do acordo" onClose={() => setOpen(false)} wide>
          <p className="mb-3 rounded-lg bg-slate-50 p-2.5 text-sm text-slate-600">{agreement}</p>
          <form action={action} className="grid gap-3 sm:grid-cols-2">
            <fieldset className="sm:col-span-2">
              <legend className="mb-1 text-sm font-medium text-brand-900">Quem executa?</legend>
              <div className="flex gap-2" role="radiogroup">
                {([["ROSAN", "Tarefa da Rosan"], ["CLIENTE", "Tarefa do cliente"]] as const).map(([k, l]) => (
                  <label key={k} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${owner === k ? "border-brand-900 bg-brand-900 text-white" : "border-hair bg-white"}`}>
                    <input type="radio" name="owner" value={k} checked={owner === k} onChange={() => setOwner(k)} className="sr-only" />{l}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">{owner === "ROSAN" ? "Entra na rotina da equipe e fica privada. O cliente não vê." : "Fica ligada à ata e só aparece no portal quando você publicar."}</p>
            </fieldset>
            <label className="text-sm sm:col-span-2">Título<input name="title" required minLength={3} maxLength={200} className="input mt-1" /></label>
            <label className="text-sm sm:col-span-2">Descrição{owner === "CLIENTE" && " (o cliente lê)"}<textarea name="description" rows={2} maxLength={4000} className="input mt-1" /></label>
            <label className="text-sm">Prazo<input name="dueDate" type="date" required defaultValue={today} className="input mt-1" /></label>
            <label className="text-sm">Hora<input name="dueTime" type="time" defaultValue="18:00" className="input mt-1" /></label>
            <label className="text-sm">{owner === "CLIENTE" ? "Quem acompanha na Rosan" : "Responsável interno"}<select name="assigneeId" defaultValue={me} className="input mt-1">{assignees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            <label className="text-sm">Prioridade<select name="priority" defaultValue="NORMAL" className="input mt-1"><option value="BAIXA">Baixa</option><option value="NORMAL">Normal</option><option value="ALTA">Alta</option><option value="URGENTE">Urgente</option></select></label>
            <label className="text-sm sm:col-span-2">Observações complementares (internas)<input name="notes" maxLength={2000} className="input mt-1" /></label>
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>Cancelar</button><button className="btn-primary btn-sm">Criar tarefa</button></div>
          </form>
        </Dialog>
      )}
    </>
  );
}
