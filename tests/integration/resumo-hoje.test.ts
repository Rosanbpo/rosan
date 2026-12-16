import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/server/db";
import { addReminder, listReminders, reminderToRequest, reminderToTask } from "@/server/services/client-reminders";
import { createClient } from "@/server/services/clients";
import { addQuickNote, deleteQuickNote, listQuickNotes, quickNoteToReminder, quickNoteToTask, updateQuickNote } from "@/server/services/quick-notes";
import { createTask, deleteTask, listTasks, postponeTask } from "@/server/services/tasks";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
beforeEach(resetDb);

async function setup() {
  const s = await setupOrg();
  const c = await createClient(s.admin, { legalName: "Cliente Ltda", tradeName: "Cliente", status: "ATIVO", services: [], memberIds: [] });
  const mk = (title: string) => createTask(s.admin, { clientId: c.id, title, category: "OUTRAS", priority: "NORMAL", dueDate: "2026-11-10", dueTime: "10:00", checklist: [], assigneeId: s.admin.userId });
  return { s, c, mk };
}
const NOW = new Date("2026-11-12T13:00:00Z"); // quinta-feira 10:00 em São Paulo
const dueOf = async (id: string) => (await prisma.task.findUniqueOrThrow({ where: { id } })).dueAt;

describe("Resumo de Hoje: adiar, excluir e lembretes", () => {
  it("adia para mais tarde hoje, amanhã, próximo dia útil e data escolhida", async () => {
    const { s, mk } = await setup();
    const t = await mk("Conciliar");
    await postponeTask(s.admin, t.id, "LATER_TODAY", undefined, NOW);
    expect((await dueOf(t.id)).toISOString()).toBe("2026-11-12T15:00:00.000Z");
    await postponeTask(s.admin, t.id, "TOMORROW", undefined, NOW);
    expect((await dueOf(t.id)).toISOString().slice(0, 10)).toBe("2026-11-13");
    await postponeTask(s.admin, t.id, "NEXT_BUSINESS_DAY", undefined, new Date("2026-11-13T13:00:00Z")); // sexta → segunda
    expect((await dueOf(t.id)).toISOString().slice(0, 10)).toBe("2026-11-16");
    await postponeTask(s.admin, t.id, "CUSTOM", { date: "2026-12-01", time: "14:30" }, NOW);
    expect((await dueOf(t.id)).toISOString()).toBe("2026-12-01T17:30:00.000Z");
    await expect(postponeTask(s.admin, t.id, "CUSTOM", { date: "2026-11-01", time: "09:00" }, NOW)).rejects.toThrow("futuro");
    await expect(postponeTask(s.admin, t.id, "CUSTOM", {}, NOW)).rejects.toThrow("data");
  });

  it("excluir arquiva (não apaga) e some das listas", async () => {
    const { s, c, mk } = await setup();
    const t = await mk("Excluir");
    await deleteTask(s.admin, t.id);
    expect((await listTasks(s.admin, { clientId: c.id })).rows.map((r) => r.id)).not.toContain(t.id);
    expect((await prisma.task.findUniqueOrThrow({ where: { id: t.id } })).archivedAt).toBeTruthy();
  });

  it("lembrete vira tarefa com todos os campos e mantém o vínculo", async () => {
    const { s, c } = await setup();
    await prisma.clientMember.create({ data: { clientId: c.id, userId: s.op.userId } });
    const r = await addReminder(s.admin, c.id, "Cobrar extrato");
    const task = await reminderToTask(s.admin, r.id, { title: "Cobrar extrato do Itaú", description: "Por WhatsApp", dueDate: "2026-12-05", dueTime: "09:30", priority: "ALTA", assigneeId: s.op.userId });
    expect(task.title).toBe("Cobrar extrato do Itaú");
    expect(task.priority).toBe("ALTA");
    expect(task.assigneeId).toBe(s.op.userId);
    const [saved] = await listReminders(s.admin, c.id);
    expect(saved!.taskId).toBe(task.id);
    expect(saved!.done).toBe(true);
  });

  it("lembrete vira pedido ao cliente (rascunho), guarda o vínculo e não duplica", async () => {
    const { s, c } = await setup();
    const r = await addReminder(s.admin, c.id, "Pedir contrato social");
    const req = await reminderToRequest(s.admin, r.id, { kind: "DOCUMENTO", title: "Contrato social", description: "Envie o contrato social atualizado." });
    expect(req.status).toBe("RASCUNHO");
    expect(req.kind).toBe("DOCUMENTO");
    const [saved] = await listReminders(s.admin, c.id);
    expect(saved!.requestId).toBe(req.id);
    await expect(reminderToRequest(s.admin, r.id)).rejects.toThrow("já foi resolvido");
    expect(await prisma.clientRequest.count()).toBe(1);
  });
});

describe("Observações rápidas", () => {
  it("salva, edita, converte em lembrete e exclui; operador só edita as próprias", async () => {
    const { s, c } = await setup();
    await prisma.clientMember.create({ data: { clientId: c.id, userId: s.op.userId } });
    const n = await addQuickNote(s.admin, c.id, "Cliente quer reunião mensal");
    await updateQuickNote(s.admin, n.id, "Cliente quer reunião mensal às quintas");
    expect((await listQuickNotes(s.admin, c.id))[0]!.content).toContain("quintas");
    await quickNoteToReminder(s.admin, n.id);
    expect((await listReminders(s.admin, c.id)).map((r) => r.text)).toContain("Cliente quer reunião mensal às quintas");
    const t = await quickNoteToTask(s.admin, n.id);
    expect(t.title).toBe("Cliente quer reunião mensal às quintas");
    expect(t.clientId).toBe(c.id);
    expect(t.assigneeId).toBe(s.admin.userId);
    await expect(updateQuickNote(s.op, n.id, "invadindo")).rejects.toThrow();
    await deleteQuickNote(s.admin, n.id);
    expect(await listQuickNotes(s.admin, c.id)).toHaveLength(0);
  });
});
