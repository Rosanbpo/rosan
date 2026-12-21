import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { createClient } from "@/server/services/clients";
import { createMeeting, listMeetings, meetingsWithoutMinute, portalMeetings, setMeetingStatus, updateMeeting } from "@/server/services/meetings";
import { addAgreement, createAgreementTask, createMinute, declareCommitmentDone, deleteAgreement, getMinute, listMinutes, markAgreementShare, notifyCommitmentChange, portalCommitments, publishCommitments, unpublishAgreement, updateMinute } from "@/server/services/minutes";
import { acceptInvite, inviteToPortal, readSession } from "@/server/services/portal-auth";
import { finishTask } from "@/server/services/timer";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
const BASE = "https://portal.test";
/** Prazo sempre no futuro (data no fuso de São Paulo), para o teste não "vencer" com o calendário. */
const futureDay = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
let sent: Array<{ to: string[]; subject: string; text?: string }>;

beforeEach(async () => {
  await resetDb();
  sent = [];
  process.env.RESEND_API_KEY = "k";
  process.env.MAIL_FROM = "Rosan <x@rosan.test>";
  vi.stubGlobal("fetch", vi.fn(async (_u: string, init: { body: string }) => {
    const b = JSON.parse(init.body) as { to: string[]; subject: string; text?: string };
    sent.push(b);
    return new Response("{}", { status: 200 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

async function world() {
  const s = await setupOrg();
  const a = await createClient(s.admin, { legalName: "A Ltda", tradeName: "Empresa A", status: "ATIVO", services: [], memberIds: [] });
  const b = await createClient(s.admin, { legalName: "B Ltda", tradeName: "Empresa B", status: "ATIVO", services: [], memberIds: [] });
  const portal = async (clientId: string, email: string) => {
    const inv = await inviteToPortal(s.admin, clientId, { name: "Maria Silva", email });
    return (await readSession((await acceptInvite(inv.token!, "senhaforte123")).token))!;
  };
  return { ...s, a, b, pa: await portal(a.id, "maria@a.com"), pb: await portal(b.id, "joao@b.com") };
}
const meeting = { title: "Acompanhamento financeiro", date: "2099-12-15", startTime: "14:30", endTime: "15:30", format: "ONLINE", link: "https://meet.example.com/abc", meetingType: "ACOMPANHAMENTO", description: "Pauta: fluxo de caixa" };

describe("Reuniões", () => {
  it("cadastra uma vez, aparece no portal com link válido, notifica e isola por cliente", async () => {
    const w = await world();
    const m = await createMeeting(w.admin, w.a.id, meeting, { baseUrl: BASE });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toEqual(["maria@a.com"]);
    const p = await portalMeetings(w.pa, w.a.id);
    expect(p.next).toMatchObject({ title: "Acompanhamento financeiro", date: "2099-12-15", startTime: "14:30", link: "https://meet.example.com/abc", format: "ONLINE" });
    expect((await portalMeetings(w.pb, w.b.id)).upcoming).toHaveLength(0);
    await expect(portalMeetings(w.pb, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect(m.id).toBeTruthy();
  });

  it("link inválido é recusado, presencial exige local e não mostra link", async () => {
    const w = await world();
    await expect(createMeeting(w.admin, w.a.id, { ...meeting, link: "javascript:alert(1)" }, { baseUrl: BASE })).rejects.toThrow("https://");
    await expect(createMeeting(w.admin, w.a.id, { ...meeting, format: "PRESENCIAL", link: "" }, { baseUrl: BASE })).rejects.toThrow("local");
    await createMeeting(w.admin, w.a.id, { ...meeting, format: "PRESENCIAL", location: "Rua A, 10", link: "" }, { baseUrl: BASE });
    expect((await portalMeetings(w.pa, w.a.id)).next).toMatchObject({ location: "Rua A, 10", link: null });
  });

  it("reagenda, notifica, guarda histórico; cancelar avisa; encerrada não edita", async () => {
    const w = await world();
    const m = await createMeeting(w.admin, w.a.id, meeting, { baseUrl: BASE });
    sent.length = 0;
    const r = await updateMeeting(w.admin, m.id, { ...meeting, date: "2099-12-18", startTime: "10:00" }, { baseUrl: BASE });
    expect(r.status).toBe("REAGENDADA");
    expect(sent).toHaveLength(1);
    sent.length = 0;
    await updateMeeting(w.admin, m.id, { ...meeting, date: "2099-12-18", startTime: "10:00", description: "Nova pauta" }, { baseUrl: BASE });
    expect(sent).toHaveLength(0); // mudança sem impacto não notifica
    await setMeetingStatus(w.admin, m.id, "CANCELADA", { baseUrl: BASE, reason: "Imprevisto" });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).toContain("cancelada");
    const [row] = await listMeetings(w.admin, w.a.id);
    expect(row!.events.map((e) => e.kind)).toEqual(["CRIADA", "REAGENDADA", "EDITADA", "CANCELADA"]);
    expect(row!.events.every((e) => e.authorName)).toBe(true);
    const p = await portalMeetings(w.pa, w.a.id);
    expect(p.upcoming).toHaveLength(0);
    expect(p.history[0]!.status).toBe("CANCELADA");
    await expect(updateMeeting(w.admin, m.id, meeting, { baseUrl: BASE })).rejects.toThrow("encerrada");
  });
});

describe("Atas, acordos e tarefas", () => {
  async function ata(w: Awaited<ReturnType<typeof world>>) {
    const mt = await createMeeting(w.admin, w.a.id, { ...meeting, date: "2026-12-15" }, { baseUrl: BASE, notify: false });
    const min = await createMinute(w.admin, w.a.id, { meetingId: mt.id, internalNotes: "SEGREDO INTERNO: cliente atrasa pagamentos", participants: "Maria; Roberta" });
    return { mt, min };
  }

  it("a ata se preenche com a reunião existente, não duplica e guarda histórico das edições", async () => {
    const w = await world();
    const { mt, min } = await ata(w);
    expect(min.title).toBe(mt.title);
    expect(min.meetingType).toBe("ACOMPANHAMENTO");
    expect(await meetingsWithoutMinute(w.admin, w.a.id)).toHaveLength(0);
    await expect(createMinute(w.admin, w.a.id, { meetingId: mt.id })).rejects.toThrow("já tem uma ata");
    await updateMinute(w.admin, min.id, { internalNotes: "Texto novo" });
    const full = await getMinute(w.admin, min.id);
    expect(full.events.map((e) => e.kind)).toEqual(["CRIADA", "EDITADA"]);
    expect(full.events[1]!.detail).toContain("SEGREDO INTERNO");
    expect(full.events[1]!.authorName).toBeTruthy();
    expect((await listMinutes(w.admin, w.a.id))[0]!.participants).toBe("Maria; Roberta");
  });

  it("acordo sem tarefa é permitido; tarefa duplicada (duplo clique) é bloqueada; tarefa da Rosan fica privada", async () => {
    const w = await world();
    const { min } = await ata(w);
    const semTarefa = await addAgreement(w.admin, min.id, { description: "A Rosan apresentará análise do fluxo de caixa" });
    const ag = await addAgreement(w.admin, min.id, { description: "Cliente enviará as notas fiscais", share: true });
    const input = { owner: "ROSAN", title: "Revisar classificação", dueDate: futureDay(30), dueTime: "10:00", assigneeId: w.admin.userId };
    const r1 = await createAgreementTask(w.admin, ag.id, input);
    const r2 = await createAgreementTask(w.admin, ag.id, { ...input, title: "  revisar   classificação " });
    expect(r2.duplicate).toBe(true);
    expect(r2.task.id).toBe(r1.task.id);
    expect(await prisma.task.count({ where: { agreementId: ag.id } })).toBe(1);
    expect(r1.task).toMatchObject({ clientId: w.a.id, minuteId: min.id, agreementId: ag.id, forClient: false });
    await publishCommitments(w.admin, min.id, { baseUrl: BASE });
    const c = await portalCommitments(w.pa, w.a.id);
    expect(c.groups[0]!.agreements.map((a) => a.description)).toEqual(["Cliente enviará as notas fiscais"]);
    expect(c.groups[0]!.actions).toHaveLength(0); // tarefa da Rosan não aparece
    await deleteAgreement(w.admin, semTarefa.id);
    await expect(deleteAgreement(w.admin, ag.id)).rejects.toThrow("publicado");
  });

  it("publicação é deliberada: nada vai ao portal antes; só o marcado; o interno nunca vaza; um aviso", async () => {
    const w = await world();
    const { min } = await ata(w);
    const pub = await addAgreement(w.admin, min.id, { description: "Organizar notas de novembro", context: "CONTEXTO PRIVADO", share: true });
    const priv = await addAgreement(w.admin, min.id, { description: "Acordo só interno" });
    await createAgreementTask(w.admin, pub.id, { owner: "CLIENTE", title: "Enviar notas fiscais", description: "Notas de novembro", dueDate: futureDay(30) });
    await createAgreementTask(w.admin, priv.id, { owner: "CLIENTE", title: "Tarefa de acordo privado", dueDate: futureDay(31) });
    expect((await portalCommitments(w.pa, w.a.id)).groups).toHaveLength(0); // antes de publicar
    sent.length = 0;
    const res = await publishCommitments(w.admin, min.id, { baseUrl: BASE });
    expect(res).toMatchObject({ agreements: 1, tasks: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).toContain("compromissos");
    const c = await portalCommitments(w.pa, w.a.id);
    const dump = JSON.stringify(c) + sent.map((s) => s.text).join();
    expect(dump).not.toContain("SEGREDO INTERNO");
    expect(dump).not.toContain("CONTEXTO PRIVADO");
    expect(dump).not.toContain("Acordo só interno");
    expect(dump).not.toContain("Tarefa de acordo privado");
    expect(c.groups[0]!.actions.map((t) => t.title)).toEqual(["Enviar notas fiscais"]);
    expect(c.groups[0]!.actions[0]!.statusLabel).toBe("Pendente");
    await expect(publishCommitments(w.admin, min.id, { baseUrl: BASE })).rejects.toThrow("Nada novo");
    // isolamento
    expect((await portalCommitments(w.pb, w.b.id)).groups).toHaveLength(0);
    await expect(portalCommitments(w.pb, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
    // operador não publica
    await expect(publishCommitments(w.op, min.id, { baseUrl: BASE })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("cliente declara cumprimento sem concluir; Rosan conclui na tarefa e o portal reflete; retirar esconde", async () => {
    const w = await world();
    const { min } = await ata(w);
    const ag = await addAgreement(w.admin, min.id, { description: "Enviar fornecedores", share: true });
    const { task } = await createAgreementTask(w.admin, ag.id, { owner: "CLIENTE", title: "Enviar relação de fornecedores", dueDate: futureDay(32), assigneeId: w.admin.userId });
    await publishCommitments(w.admin, min.id, { baseUrl: BASE });
    await declareCommitmentDone(w.pa, w.a.id, task.id);
    await expect(declareCommitmentDone(w.pa, w.a.id, task.id)).rejects.toThrow("já informou");
    let c = await portalCommitments(w.pa, w.a.id);
    expect(c.groups[0]!.actions[0]).toMatchObject({ declared: true, statusLabel: expect.not.stringMatching(/Concluída/) });
    await expect(declareCommitmentDone(w.pb, w.b.id, task.id)).rejects.toBeInstanceOf(ForbiddenError);
    await finishTask(w.admin, task.id);
    c = await portalCommitments(w.pa, w.a.id);
    expect(c.groups[0]!.actions[0]!.statusLabel).toBe("Concluída");
    expect(c.pending).toBe(0);
    await unpublishAgreement(w.admin, ag.id);
    expect((await portalCommitments(w.pa, w.a.id)).groups).toHaveLength(0);
    await markAgreementShare(w.admin, ag.id, false);
  });

  it("tarefa atrasada aparece como Atrasada e mudança de prazo publicada notifica", async () => {
    const w = await world();
    const { min } = await ata(w);
    const ag = await addAgreement(w.admin, min.id, { description: "Algo antigo", share: true });
    const { task } = await createAgreementTask(w.admin, ag.id, { owner: "CLIENTE", title: "Enviar contrato", dueDate: futureDay(32) });
    await publishCommitments(w.admin, min.id, { baseUrl: BASE });
    await prisma.task.update({ where: { id: task.id }, data: { dueAt: new Date("2020-01-01T12:00:00Z") } });
    expect((await portalCommitments(w.pa, w.a.id)).groups[0]!.actions[0]!.statusLabel).toBe("Atrasada");
    sent.length = 0;
    expect((await notifyCommitmentChange(w.admin, task.id, "novo prazo 30/12", { baseUrl: BASE })).notified).toBe(true);
    expect(sent).toHaveLength(1);
    const internal = await createAgreementTask(w.admin, ag.id, { owner: "ROSAN", title: "Interna", dueDate: futureDay(32) });
    expect((await notifyCommitmentChange(w.admin, internal.task.id, "x", { baseUrl: BASE })).notified).toBe(false);
  });

  it("atas antigas (observações e atas) continuam intactas", async () => {
    const w = await world();
    await prisma.clientNote.create({ data: { organizationId: w.org.id, clientId: w.a.id, kind: "ATA", title: "Ata antiga", content: "conteúdo antigo", meetingDate: new Date("2026-01-10") } });
    expect(await prisma.clientNote.count({ where: { kind: "ATA" } })).toBe(1);
    expect(JSON.stringify(await portalMeetings(w.pa, w.a.id))).not.toContain("conteúdo antigo");
  });
});
