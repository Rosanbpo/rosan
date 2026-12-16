import { NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { instantToLocalDate } from "@/domain/dates";
import { APP_TIMEZONE } from "../config";
import { createReminderFromNote } from "./client-reminders";
import { createTask } from "./tasks";

/**
 * Observações rápidas do Resumo de Hoje. Usam o cadastro de observações do cliente (tipo RAPIDA),
 * são só internas (o portal nunca lê esta tabela) e guardam data, hora e autora.
 */
export async function listQuickNotes(actor: Actor, clientId: string) {
  await assertClientAccess(actor, clientId);
  const rows = await prisma.clientNote.findMany({ where: { organizationId: actor.organizationId, clientId, kind: "RAPIDA" }, orderBy: { createdAt: "desc" }, take: 50, include: { author: { select: { name: true } } } });
  return rows.map((r) => ({ id: r.id, content: r.content, createdAt: r.createdAt, updatedAt: r.updatedAt, author: r.author?.name ?? null, authorId: r.authorId }));
}

export async function addQuickNote(actor: Actor, clientId: string, content: string) {
  await assertClientAccess(actor, clientId);
  const text = content.trim().slice(0, 4000);
  if (text.length < 2) throw new ValidationError("Escreva a observação.");
  return prisma.clientNote.create({ data: { organizationId: actor.organizationId, clientId, kind: "RAPIDA", title: text.slice(0, 80), content: text, authorId: actor.userId } });
}

async function own(actor: Actor, id: string) {
  const n = await prisma.clientNote.findFirst({ where: { id, organizationId: actor.organizationId, kind: "RAPIDA" } });
  if (!n) throw new NotFoundError("Observação não encontrada.");
  await assertClientAccess(actor, n.clientId);
  return n;
}

/** Gestores editam qualquer observação; as demais pessoas, só as próprias. */
function assertCanEdit(actor: Actor, n: { authorId: string | null }) {
  if (actor.role === "OPERADOR" && n.authorId !== actor.userId) throw new ValidationError("Você só edita as suas observações.");
}

export async function updateQuickNote(actor: Actor, id: string, content: string) {
  const n = await own(actor, id);
  assertCanEdit(actor, n);
  const text = content.trim().slice(0, 4000);
  if (text.length < 2) throw new ValidationError("Escreva a observação.");
  await prisma.clientNote.update({ where: { id }, data: { content: text, title: text.slice(0, 80) } });
  return n;
}

export async function deleteQuickNote(actor: Actor, id: string) {
  const n = await own(actor, id);
  assertCanEdit(actor, n);
  await prisma.clientNote.delete({ where: { id } });
  return n;
}

/** Transforma a observação em lembrete sem copiar e colar. A observação permanece como registro. */
export async function quickNoteToReminder(actor: Actor, id: string) {
  const n = await own(actor, id);
  return createReminderFromNote(actor, n.clientId, n.content);
}

/** Transforma a anotação em tarefa do cliente para hoje, atribuída a quem clicou. A anotação permanece como registro. */
export async function quickNoteToTask(actor: Actor, id: string) {
  const n = await own(actor, id);
  const [first, ...rest] = n.content.trim().split("\n");
  return createTask(actor, {
    clientId: n.clientId,
    title: first.slice(0, 140),
    description: rest.join("\n").trim() || (first.length > 140 ? first : ""),
    category: "OUTRAS",
    priority: "NORMAL",
    dueDate: instantToLocalDate(new Date(), APP_TIMEZONE),
    dueTime: "18:00",
    assigneeId: actor.userId,
    checklist: [],
  });
}
