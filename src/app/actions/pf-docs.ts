"use server";

import type { ActionState } from "@/lib/action-state";
import { runAction } from "@/server/action-utils";
import * as docs from "@/server/services/pf-docs";

const paths = (id: string) => ({
  revalidate: [`/clientes/${id}`, "/rosan-life"],
});

/** Salvamento automático: não revalida a página para não interromper a digitação. */
export async function saveDocChangesAction(
  clientId: string,
  docId: string,
  changes: Record<string, unknown>,
): Promise<ActionState & { savedAt?: string }> {
  let savedAt: string | undefined;
  const r = await runAction(
    async (a) => {
      const res = await docs.saveDocumentChanges(a, clientId, docId, changes);
      savedAt = res.savedAt.toISOString();
      return "Salvo.";
    },
    { revalidate: [] },
  );
  return { ...(r ?? {}), ok: !!r?.ok, savedAt };
}

export async function completeDocAction(
  clientId: string,
  docId: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    await docs.completeDocument(a, clientId, docId);
    return "Documento concluído.";
  }, paths(clientId));
}

export async function reopenDocAction(
  clientId: string,
  docId: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    const v = await docs.reopenDocument(a, clientId, docId);
    return `Versão ${v} aberta para edição.`;
  }, paths(clientId));
}
