import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { createClient } from "@/server/services/clients";
import { addStage, applyDefaultJourney, deleteStage, listJourney, moveStage, portalJourney, updateStage } from "@/server/services/client-journey";
import { createMeeting, setMeetingStatus } from "@/server/services/meetings";
import { addAgreement, createMinute, publishCommitments } from "@/server/services/minutes";
import { portalFeed } from "@/server/services/portal-data";
import { acceptInvite, inviteToPortal, readSession } from "@/server/services/portal-auth";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
beforeEach(async () => {
  await resetDb();
  process.env.RESEND_API_KEY = "k";
  process.env.MAIL_FROM = "Rosan <x@rosan.test>";
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
});
afterEach(() => vi.unstubAllGlobals());

async function world() {
  const s = await setupOrg();
  const a = await createClient(s.admin, { legalName: "A Ltda", tradeName: "Empresa A", status: "IMPLANTACAO", services: [], memberIds: [] });
  const b = await createClient(s.admin, { legalName: "B Ltda", tradeName: "Empresa B", status: "ATIVO", services: [], memberIds: [] });
  const portal = async (clientId: string, email: string) => (await readSession((await acceptInvite((await inviteToPortal(s.admin, clientId, { name: "Maria Silva", email })).token!, "senhaforte123")).token))!;
  return { ...s, a, b, pa: await portal(a.id, "maria@a.com"), pb: await portal(b.id, "joao@b.com") };
}

describe("Jornada do cliente", () => {
  it("modelo padrão com 7 etapas, uma só vez; sem jornada o portal mostra vazio sem percentual", async () => {
    const w = await world();
    expect((await portalJourney(w.pa, w.a.id)).stages).toHaveLength(0);
    await applyDefaultJourney(w.admin, w.a.id);
    await expect(applyDefaultJourney(w.admin, w.a.id)).rejects.toThrow("já tem uma jornada");
    const j = await portalJourney(w.pa, w.a.id);
    expect(j.stages).toHaveLength(7);
    expect(j.current?.name).toBe("Contratação");
    expect(j.progress).toMatchObject({ done: 0, total: 7, pct: 0 });
    expect(await prisma.clientJourneyStage.count({ where: { clientId: w.b.id } })).toBe(0);
  });

  it("só a equipe administra: operador não altera; portal só lê", async () => {
    const w = await world();
    await expect(applyDefaultJourney(w.op, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
    await applyDefaultJourney(w.admin, w.a.id);
    const [first] = await listJourney(w.admin, w.a.id);
    await expect(updateStage(w.op, first!.id, { name: "x", status: "CONCLUIDA" })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("concluir registra a data, atualiza o progresso e a etapa atual", async () => {
    const w = await world();
    await applyDefaultJourney(w.admin, w.a.id);
    const st = await listJourney(w.admin, w.a.id);
    await updateStage(w.admin, st[0]!.id, { name: st[0]!.name, status: "CONCLUIDA", visible: true });
    await updateStage(w.admin, st[1]!.id, { name: st[1]!.name, status: "AGUARDANDO_CLIENTE", clientAction: "Envie o CNPJ e o contrato social", ownerName: "Roberta", visible: true });
    const j = await portalJourney(w.pa, w.a.id);
    expect(j.progress).toMatchObject({ done: 1, total: 7, pct: 14 });
    expect(j.stages[0]!.completedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(j.current).toMatchObject({ name: st[1]!.name, status: "AGUARDANDO_CLIENTE", clientAction: "Envie o CNPJ e o contrato social", owner: "Roberta" });
    await updateStage(w.admin, st[0]!.id, { name: st[0]!.name, status: "EM_ANDAMENTO", visible: true });
    expect((await portalJourney(w.pa, w.a.id)).stages[0]!.completedOn).toBeNull();
  });

  it("etapa oculta não aparece nem entra no progresso; editar por cliente (incluir, mover, remover) não afeta outro cliente", async () => {
    const w = await world();
    await applyDefaultJourney(w.admin, w.a.id);
    await applyDefaultJourney(w.admin, w.b.id);
    const st = await listJourney(w.admin, w.a.id);
    await updateStage(w.admin, st[6]!.id, { name: st[6]!.name, status: "PROXIMA", visible: false });
    expect((await portalJourney(w.pa, w.a.id)).stages).toHaveLength(6);
    await addStage(w.admin, w.a.id, { name: "Treinamento", description: "Uso do portal" });
    await moveStage(w.admin, (await listJourney(w.admin, w.a.id)).at(-1)!.id, "up");
    await deleteStage(w.admin, st[5]!.id);
    const mine = await portalJourney(w.pa, w.a.id);
    expect(mine.stages.map((x) => x.name)).toContain("Treinamento");
    expect(mine.stages.map((x) => x.name)).not.toContain(st[5]!.name);
    expect((await portalJourney(w.pb, w.b.id)).stages).toHaveLength(7);
    await expect(portalJourney(w.pb, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("com uma única etapa visível não há percentual", async () => {
    const w = await world();
    await addStage(w.admin, w.a.id, { name: "Única" });
    expect((await portalJourney(w.pa, w.a.id)).progress.pct).toBeNull();
  });
});

describe("Notificações do portal", () => {
  it("trazem reuniões e compromissos publicados, com tipo, sem texto interno", async () => {
    const w = await world();
    const mt = await createMeeting(w.admin, w.a.id, { title: "Alinhamento", date: "2099-12-15", startTime: "10:00", format: "ONLINE", link: "https://meet.example.com/x", meetingType: "ALINHAMENTO" }, { baseUrl: "https://p.test" });
    await setMeetingStatus(w.admin, mt.id, "CANCELADA", { baseUrl: "https://p.test" });
    const min = await createMinute(w.admin, w.a.id, { title: "Ata X", date: "2026-12-01", internalNotes: "SEGREDO INTERNO" });
    await addAgreement(w.admin, min.id, { description: "Enviar notas", share: true });
    await publishCommitments(w.admin, min.id, { baseUrl: "https://p.test" });
    const feed = await portalFeed(w.pa, w.a.id);
    const types = feed.map((f) => f.type);
    expect(types).toContain("Reuniões");
    expect(types).toContain("Compromissos");
    expect(feed.some((f) => f.title.startsWith("Reunião cancelada"))).toBe(true);
    expect(JSON.stringify(feed)).not.toContain("SEGREDO INTERNO");
    expect((await portalFeed(w.pb, w.b.id)).length).toBe(0);
  });
});
