"use server";

import type { ActionState } from "@/lib/action-state";
import { runAction } from "@/server/action-utils";
import * as reminders from "@/server/services/client-reminders";

const REVALIDATE = { revalidate: ["layout"] };

export async function addReminderAction(clientId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await reminders.addReminder(actor, clientId, String(fd.get("text") ?? ""), String(fd.get("dueOn") ?? "") || null);
    return "Lembrete salvo.";
  }, REVALIDATE);
}

export async function toggleReminderAction(id: string, done: boolean): Promise<ActionState> {
  return runAction(async (actor) => {
    await reminders.setReminderDone(actor, id, done);
  }, REVALIDATE);
}

export async function deleteReminderAction(id: string): Promise<ActionState> {
  return runAction(async (actor) => {
    await reminders.deleteReminder(actor, id);
    return "Lembrete removido.";
  }, REVALIDATE);
}

export async function reminderToTaskAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await reminders.reminderToTask(actor, id, {
      title: String(fd.get("title") ?? ""), description: String(fd.get("description") ?? ""), dueDate: String(fd.get("dueDate") ?? ""),
      dueTime: String(fd.get("dueTime") ?? ""), priority: String(fd.get("priority") ?? "") || undefined, assigneeId: String(fd.get("assigneeId") ?? "") || undefined,
    });
    return "Tarefa criada a partir do lembrete.";
  }, REVALIDATE);
}

export async function reminderToRequestAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await reminders.reminderToRequest(actor, id, { title: String(fd.get("title") ?? ""), description: String(fd.get("description") ?? ""), kind: String(fd.get("kind") ?? "") });
    return "Rascunho de pendência criado na aba Pendências. Nada foi enviado.";
  }, REVALIDATE);
}
