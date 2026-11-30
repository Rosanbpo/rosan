"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { formObject, runAction } from "@/server/action-utils";
import * as notes from "@/server/services/client-notes";
import { noteToText } from "@/lib/note-html";

const TAB = { PARTICULARIDADE: "observacoes", ATA: "atas", RAPIDA: "hoje" } as const;

export async function createClientNoteAction(clientId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let kind: keyof typeof TAB = "PARTICULARIDADE";
  const res = await runAction(async (actor) => {
    kind = (await notes.createClientNote(actor, clientId, formObject(fd))).kind;
  });
  if (res?.ok) redirect(`/clientes/${clientId}?aba=${TAB[kind]}`);
  return res;
}

export async function updateClientNoteAction(noteId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let target = "";
  const res = await runAction(async (actor) => {
    const n = await notes.updateClientNote(actor, noteId, formObject(fd));
    target = `/clientes/${n.clientId}?aba=${TAB[n.kind]}`;
  });
  if (res?.ok) redirect(target);
  return res;
}

export async function deleteClientNoteAction(clientId: string, noteId: string, _: ActionState): Promise<ActionState> {
  return runAction(async (actor) => {
    await notes.deleteClientNote(actor, noteId);
    revalidatePath(`/clientes/${clientId}`);
    return "Registro removido.";
  });
}

/** Salva do bloco de notas: vira um post-it (observação) sem sair da aba. O título sai da primeira linha. */
export async function quickClientNoteAction(clientId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const raw = formObject(fd);
  const content = String(raw.content ?? "").trim();
  const first = (noteToText(content).split("\n").find((l) => l.trim()) ?? "").replace(/^[#>*\-\s]+/, "").replace(/\*\*/g, "").trim();
  const title = String(raw.title ?? "").trim() || (first.length > 70 ? `${first.slice(0, 67)}…` : first) || "Observação";
  const res = await runAction(async (actor) => {
    await notes.createClientNote(actor, clientId, { ...raw, kind: "PARTICULARIDADE", title, content });
    revalidatePath(`/clientes/${clientId}`);
    return "Post-it salvo.";
  });
  return res;
}
