"use server";

import type { ActionState } from "@/lib/action-state";
import { runAction } from "@/server/action-utils";
import * as notes from "@/server/services/quick-notes";

const R = { revalidate: ["layout"] };

export async function addQuickNoteAction(clientId: string, content: string): Promise<ActionState> {
  return runAction(async (actor) => { await notes.addQuickNote(actor, clientId, content); }, R);
}
/** Autosave: não revalida a tela para não atrapalhar a digitação. */
export async function saveQuickNoteAction(id: string, content: string): Promise<ActionState> {
  return runAction(async (actor) => { await notes.updateQuickNote(actor, id, content); });
}
export async function deleteQuickNoteAction(id: string): Promise<ActionState> {
  return runAction(async (actor) => { await notes.deleteQuickNote(actor, id); return "Observação excluída."; }, R);
}
export async function quickNoteToReminderAction(id: string): Promise<ActionState> {
  return runAction(async (actor) => { await notes.quickNoteToReminder(actor, id); return "Lembrete criado a partir da observação."; }, R);
}
export async function quickNoteToTaskAction(id: string): Promise<ActionState> {
  return runAction(async (actor) => { await notes.quickNoteToTask(actor, id); return "Tarefa criada a partir da anotação."; }, { revalidate: ["layout", "/hoje", "/tarefas"] });
}
