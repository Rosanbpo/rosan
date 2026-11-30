import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { saveMaterial } from "@/server/services/library";
import { createManualItem, deleteManualItem, getInventoryItem, inventorySummary, linkItems, listInventory, originalPreview, reviewInventoryItem, runSurvey } from "@/server/services/inventory";
import { resetDb, setupOrg } from "./helpers";

beforeEach(resetDb);

describe("Inventário da Estrutura da Rosan", () => {
  it("levanta o que existe sem alterar os registros originais e sem duplicar a cada rodada", async () => {
    const s = await setupOrg();
    await saveMaterial(s.admin, null, { title: "Contrato modelo", category: "Contratos e propostas", body: "Texto do contrato" });
    const before = { mat: await prisma.material.count(), esteira: await prisma.esteiraCustom.count(), tpl: await prisma.routineTemplate.count(), tasks: await prisma.task.count() };
    const r1 = await runSurvey(s.admin);
    expect(r1.created).toBeGreaterThan(30);
    const sum1 = await inventorySummary(s.admin);
    expect(sum1.jornadas).toBe(9);
    expect(sum1.total).toBe(r1.total);
    const r2 = await runSurvey(s.admin);
    expect(r2.created).toBe(0);
    expect((await inventorySummary(s.admin)).total).toBe(sum1.total);
    expect({ mat: await prisma.material.count(), esteira: await prisma.esteiraCustom.count(), tpl: await prisma.routineTemplate.count(), tasks: await prisma.task.count() }).toEqual(before);
    const mat = (await listInventory(s.admin, { q: "Contrato modelo" })).find((i) => i.sourceType === "material")!;
    expect(mat.implStatus).toBe("IMPLEMENTADO");
    expect(mat.validation).toBe("AGUARDANDO_VALIDACAO");
    expect(await originalPreview(s.admin, mat)).toContain("Texto do contrato");
  });

  it("não aprova sozinho e preserva a validação e as notas nas rodadas seguintes", async () => {
    const s = await setupOrg();
    await runSurvey(s.admin);
    const item = (await listInventory(s.admin, { kinds: ["JORNADA"] }))[0];
    expect(item.validation).toBe("AGUARDANDO_VALIDACAO");
    await reviewInventoryItem(s.admin, item.id, { validation: "NECESSITA_AJUSTES", notes: "Rever prazos", decision: "CORRIGIR", needsCentralize: true, pendencies: "Falta checklist" });
    await runSurvey(s.admin);
    const again = (await getInventoryItem(s.admin, item.id))!.item;
    expect(again.validation).toBe("NECESSITA_AJUSTES");
    expect(again.notes).toBe("Rever prazos");
    expect(again.decision).toBe("CORRIGIR");
    expect(again.needsCentralize).toBe(true);
    expect(again.pendencies).toBe("Falta checklist");
    await expect(reviewInventoryItem(s.admin, item.id, { validation: "QUALQUER" })).rejects.toThrow();
  });

  it("marca duplicidades sem apagar e mantém o item quando o original some", async () => {
    const s = await setupOrg();
    await saveMaterial(s.admin, null, { title: "Boas-vindas", category: "Documentos e checklists", body: "a" });
    await saveMaterial(s.admin, null, { title: "Boas vindas", category: "Documentos e checklists", body: "b" });
    const r = await runSurvey(s.admin);
    expect(r.duplicates).toBeGreaterThanOrEqual(1);
    const dup = (await listInventory(s.admin, { impl: "DUPLICADO" }))[0];
    expect(dup.duplicateOfId).toBeTruthy();
    const mat = await prisma.material.findFirst({ where: { title: "Boas-vindas" } });
    await prisma.material.delete({ where: { id: mat!.id } });
    const total = (await inventorySummary(s.admin)).total;
    const r2 = await runSurvey(s.admin);
    expect(r2.missing).toBe(1);
    expect((await inventorySummary(s.admin)).total).toBe(total);
    const gone = (await listInventory(s.admin, { q: "Boas-vindas" })).find((i) => i.sourceId === mat!.id)!;
    expect(gone.implStatus).toBe("PRECISA_REVISAO");
  });

  it("cadastra à mão, relaciona itens e só remove o que foi cadastrado à mão", async () => {
    const s = await setupOrg();
    await runSurvey(s.admin);
    const manual = await createManualItem(s.admin, { kind: "DOCUMENTO", name: "Slide de apresentação", sourceHref: "https://canva.com/x", description: "Slide comercial" });
    await expect(createManualItem(s.admin, { kind: "DOCUMENTO", name: "Slide", sourceHref: "javascript:x" })).rejects.toThrow();
    const other = (await listInventory(s.admin, { kinds: ["JORNADA"] }))[0];
    await linkItems(s.admin, manual.id, other.id, true);
    expect((await getInventoryItem(s.admin, manual.id))!.related.map((r) => r.id)).toEqual([other.id]);
    await linkItems(s.admin, other.id, manual.id, false);
    expect((await getInventoryItem(s.admin, manual.id))!.related).toEqual([]);
    await expect(deleteManualItem(s.admin, other.id)).rejects.toThrow();
    await deleteManualItem(s.admin, manual.id);
    expect(await prisma.structureInventoryItem.findUnique({ where: { id: other.id } })).toBeTruthy();
  });

  it("só a administradora acessa", async () => {
    const s = await setupOrg();
    await expect(runSurvey(s.op)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listInventory(s.gestor)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createManualItem(s.op, { kind: "POP", name: "Teste" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("Estrutura: telas por área, processos e busca", () => {
  it("mostra etapas, checklist e resultado do POP sem abrir o documento, e registra atividades reais", async () => {
    const { createProcedure } = await import("@/server/services/procedures");
    const { areaCards, attentionItems, listProcesses, processDetail, recentActivity, searchStructure } = await import("@/server/services/inventory");
    const s = await setupOrg();
    await createProcedure(s.admin, { title: "Fechamento mensal", category: "FECHAMENTO_MENSAL", status: "PUBLICADO", objective: "Fechar o mês", responsible: "Roberta", content: "1. Conferir extratos\n2. Conciliar o banco\n- [ ] Extrato anexado\n- [ ] Saldo conferido\n> [resultado] Entrega: Mês fechado sem pendências\n\n> [aviso] Atenção: Não fechar com lançamento sem categoria" });
    await runSurvey(s.admin);
    const procs = await listProcesses(s.admin, { q: "Fechamento" });
    const p = procs.find((x) => x.kind === "POP")!;
    expect(p.steps).toBe(2);
    expect(p.checks).toBe(2);
    const d = (await processDetail(s.admin, p.id))!;
    expect(d.steps.map((x) => x.text)).toEqual(["Conferir extratos", "Conciliar o banco"]);
    expect(d.checks).toHaveLength(2);
    expect(d.results[0]!.text).toContain("Mês fechado");
    expect(d.exceptions).toHaveLength(1);
    expect((await searchStructure(s.admin, "Saldo conferido")).pops.length).toBe(1);
    await reviewInventoryItem(s.admin, p.id, { validation: "NECESSITA_AJUSTES" });
    expect((await attentionItems(s.admin)).some((i) => i.id === p.id)).toBe(true);
    const act = await recentActivity(s.admin);
    expect(act.length).toBeGreaterThanOrEqual(2);
    expect(await areaCards(s.admin)).toEqual(expect.any(Array));
    await expect(processDetail(s.op, p.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(recentActivity(s.op)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
