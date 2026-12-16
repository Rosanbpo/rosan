"use server";

import { redirect } from "next/navigation";
import { TASK_ACTIONS, type TaskAction } from "@/domain/task-rules";
import { ValidationError } from "@/domain/permissions";
import type { ActionState } from "@/lib/action-state";
import { formObject, runAction } from "@/server/action-utils";
import * as tasks from "@/server/services/tasks";
import { updatePendingFollowUp } from "@/server/services/pendings";
import { notifyCommitmentChange } from "@/server/services/minutes";
import { portalBaseUrl, portalPath } from "@/server/portal-session";

/** Avisa o cliente só se a tarefa for um compromisso já publicado no portal. Nunca derruba a ação principal. */
async function tellClient(actor: Parameters<typeof notifyCommitmentChange>[0], taskId: string, what: string) {
  try {
    const root = `${await portalBaseUrl()}${portalPath("/portal").replace(/\/$/, "")}`;
    await notifyCommitmentChange(actor, taskId, what, { baseUrl: root });
  } catch (e) {
    console.error("[compromisso]", e);
  }
}

export async function createTaskAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(async (actor) => {
    const task = await tasks.createTask(actor, formObject(fd, { json: ["checklist"] }));
    id = task.id;
  });
  if (res?.ok) redirect(`/tarefas/${id}?criada=1`);
  return res;
}

export async function updateTaskAction(taskId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.updateTask(actor, taskId, formObject(fd));
    return "Tarefa atualizada.";
  });
}

export async function transitionAction(taskId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    const action = String(fd.get("action")) as TaskAction;
    if (!TASK_ACTIONS.includes(action)) throw new ValidationError("Ação inválida.");
    const result = await tasks.transitionTask(actor, taskId, action, {
      note: (fd.get("note") as string) || null,
      followUpDate: (fd.get("followUpDate") as string) || null,
      respondent: (fd.get("respondent") as string) || null,
    });
    if (result.status === "CANCELADA") await tellClient(actor, taskId, "cancelado");
    return `Status atualizado: ${result.status === "CONCLUIDA" ? "tarefa concluída" : "ok"}.`;
  });
}

export async function addChecklistItemAction(taskId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.addChecklistItem(actor, taskId, String(fd.get("label") ?? ""), fd.get("required") === "on");
    return "Item incluído.";
  });
}

export async function toggleChecklistItemAction(itemId: string, done: boolean): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.toggleChecklistItem(actor, itemId, done);
  });
}

export async function removeChecklistItemAction(itemId: string, _: ActionState): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.removeChecklistItem(actor, itemId);
    return "Item removido.";
  });
}

export async function addCommentAction(taskId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.addComment(actor, taskId, String(fd.get("body") ?? ""));
    return "Comentário registrado.";
  });
}

export async function addEvidenceAction(taskId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.addEvidence(actor, taskId, String(fd.get("url") ?? ""), String(fd.get("description") ?? ""));
    return "Evidência adicionada.";
  });
}

export async function removeEvidenceAction(evidenceId: string, _: ActionState): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.removeEvidence(actor, evidenceId);
    return "Evidência removida.";
  });
}

export async function updatePendingAction(pendingId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await updatePendingFollowUp(actor, pendingId, {
      followUpDate: String(fd.get("followUpDate") ?? ""),
      respondent: (fd.get("respondent") as string) || null,
      note: (fd.get("note") as string) || null,
    });
    return "Acompanhamento atualizado.";
  });
}

export async function rescheduleTaskAction(taskId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.rescheduleTask(actor, taskId, fd.get("dueDate"));
    await tellClient(actor, taskId, "novo prazo");
    return "Prazo alterado.";
  }, { revalidate: ["layout"] });
}

export async function deleteTaskAction(taskId: string, redirectTo: string | null, _: ActionState): Promise<ActionState> {
  const res = await runAction(async (actor) => {
    await tasks.deleteTask(actor, taskId);
    return "Tarefa excluída.";
  }, { revalidate: ["layout"] });
  if (res?.ok && redirectTo) redirect(redirectTo);
  return res;
}

/** Cria uma tarefa avulsa (sem cliente) sem sair da tela. */
export async function quickAvulsaAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.createTask(actor, {
      clientId: "interna",
      title: fd.get("title"),
      category: "OUTRAS",
      priority: String(fd.get("priority") ?? "NORMAL"),
      dueDate: fd.get("dueDate"),
      dueTime: String(fd.get("dueTime") || "18:00"),
      assigneeId: fd.get("assigneeId") || undefined,
      checklist: [],
    });
    return "Tarefa avulsa criada.";
  }, { revalidate: ["/hoje", "/tarefas"] });
}

/** Cria uma tarefa para o cliente direto da mesa de trabalho dele. */
export async function quickClientTaskAction(clientId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.createTask(actor, {
      clientId,
      title: fd.get("title"),
      category: String(fd.get("category") || "OUTRAS"),
      priority: "NORMAL",
      dueDate: fd.get("dueDate"),
      dueTime: String(fd.get("dueTime") || "18:00"),
      assigneeId: actor.userId,
      checklist: [],
    });
    return "Tarefa criada.";
  }, { revalidate: [`/clientes/${clientId}`, "/hoje", "/tarefas"] });
}

/** Adiar pelo Resumo de Hoje: mais tarde hoje, amanhã, próximo dia útil ou data e hora escolhidas. */
export async function postponeTaskAction(taskId: string, option: tasks.PostponeOption, date: string, time: string): Promise<ActionState> {
  return runAction(async (actor) => {
    await tasks.postponeTask(actor, taskId, option, { date, time });
    await tellClient(actor, taskId, "novo prazo");
    return "Tarefa adiada.";
  }, { revalidate: ["layout"] });
}
