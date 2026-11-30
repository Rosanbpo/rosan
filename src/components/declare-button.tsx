"use client";

import { useState, useTransition } from "react";
import { declareCommitmentAction } from "@/app/portal/actions";

export function DeclareButton({ clientId, taskId }: { clientId: string; taskId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  return (
    <div className="mt-2">
      {!done && (
        <button type="button" disabled={pending} className="rounded-lg border border-[#071938] px-3 py-1.5 text-sm text-[#071938] hover:bg-[#071938] hover:text-white disabled:opacity-60"
          onClick={() => start(async () => { const r = await declareCommitmentAction(clientId, taskId); setMsg(r.ok ? r.message ?? "Pronto." : r.error ?? "Erro."); if (r.ok) setDone(true); })}>
          {pending ? "Enviando…" : "Já concluí"}
        </button>
      )}
      {msg && <p role="status" className="mt-1 text-xs text-slate-600">{msg}</p>}
    </div>
  );
}
