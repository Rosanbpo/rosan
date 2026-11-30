import { isValidLocalDate, localDateToDbDate } from "@/domain/dates";
import { NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { createRequest } from "./client-requests";
import { createTask } from "./tasks";

/** Lembretes rápidos do cliente. Quem tem acesso ao cliente lê e escreve. */
export async function listReminders(actor: Actor, clientId: string) {
  await assertClientAccess(actor, clientId);
  return prisma.clientReminder.findMany({
    where: { organizationId: actor.organizationId, clientId },
    orderBy: [{ done: "asc" }, { dueOn: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 100,
    include: { author: { select: { name: true } } },
  });
}

async function own(actor: Actor, id: string) {
  const row = await prisma.clientReminder.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!row) throw new NotFoundError("Lembrete não encontrado.");
  await assertClientAccess(actor, row.clientId);
  return row;
}

export async function addReminder(actor: Actor, clientId: string, text: string, dueOn?: string | null) {
  await assertClientAccess(actor, clientId);
  const clean = text.trim();
  if (!clean) throw new ValidationError("Escreva o lembrete.");
  if (clean.length > 500) throw new ValidationError("O lembrete pode ter até 500 caracteres.");
  const due = dueOn?.trim() || null;
  if (due && !isValidLocalDate(due)) throw new ValidationError("Data do lembrete inválida.");
  return prisma.clientReminder.create({ data: { organizationId: actor.organizationId, clientId, text: clean, dueOn: due ? localDateToDbDate(due) : null, authorId: actor.userId } });
}

export async function setReminderDone(actor: Actor, id: string, done: boolean) {
  await own(actor, id);
  await prisma.clientReminder.update({ where: { id }, data: { done, doneAt: done ? new Date() : null } });
}

export async function deleteReminder(actor: Actor, id: string) {
  await own(actor, id);
  await prisma.clientReminder.delete({ where: { id } });
}

/** Cria uma tarefa do cliente a partir do lembrete e marca o lembrete como feito. */
export interface ReminderTaskInput { title?: string; description?: string; dueDate: string; dueTime?: string; priority?: string; assigneeId?: string }

/** Vira tarefa mantendo o vínculo (o lembrete fica concluído e aponta para a tarefa; não duplica). */
export async function reminderToTask(actor: Actor, id: string, input: string | ReminderTaskInput) {
  const r = await own(actor, id);
  if (r.taskId) throw new ValidationError("Este lembrete já virou tarefa.");
  const i: ReminderTaskInput = typeof input === "string" ? { dueDate: input } : input;
  const title = (i.title ?? "").trim() || (r.text.length > 140 ? `${r.text.slice(0, 137)}…` : r.text);
  const task = await createTask(actor, {
    clientId: r.clientId,
    title,
    description: (i.description ?? "").trim() || (r.text.length > 140 ? r.text : undefined),
    category: "OUTRAS",
    priority: i.priority || "NORMAL",
    dueDate: i.dueDate,
    dueTime: i.dueTime || "18:00",
    assigneeId: i.assigneeId || actor.userId,
    checklist: [],
  });
  await prisma.clientReminder.update({ where: { id }, data: { taskId: task.id, done: true, doneAt: new Date() } });
  return task;
}

/** Cria um RASCUNHO de pendência a partir do lembrete, guarda o vínculo (requestId) e não duplica. Nada é publicado nem enviado. */
export async function reminderToRequest(actor: Actor, id: string, input: { title?: string; description?: string; kind?: string } = {}) {
  const r = await own(actor, id);
  if (r.done || r.taskId || r.requestId) throw new ValidationError("Este lembrete já foi resolvido.");
  const kind = input.kind === "DOCUMENTO" ? "DOCUMENTO" : "GERAL";
  const title = (input.title ?? "").trim() || (r.text.length > 80 ? `${r.text.slice(0, 77)}…` : r.text);
  const req = await createRequest(actor, r.clientId, { kind, title, description: (input.description ?? "").trim() || r.text });
  await prisma.clientReminder.update({ where: { id }, data: { requestId: req.id, done: true, doneAt: new Date() } });
  return req;
}

/** Cria um lembrete a partir de texto de uma observação (o texto é guardado inteiro, sem copiar e colar). */
export async function createReminderFromNote(actor: Actor, clientId: string, text: string) {
  return addReminder(actor, clientId, text.length > 500 ? text.slice(0, 500) : text);
}
