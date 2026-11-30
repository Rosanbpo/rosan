import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/domain/permissions";
import { allowedSections, listSharedMessages, resetSystemMessage, saveAccess, saveSharedMessage, saveSystemMessage, systemMessagesFor, journeyOverview } from "@/server/services/library";
import { resetDb, setupOrg } from "./helpers";

beforeEach(resetDb);

describe("Biblioteca Rosan", () => {
  it("administradora escolhe o que cada pessoa vê; admin sempre vê tudo", async () => {
    const s = await setupOrg();
    expect(await allowedSections(s.admin)).toContain("materiais");
    expect(await allowedSections(s.op)).toEqual(["trilha", "cultura", "pops"]);
    await saveAccess(s.admin, s.op.userId, ["jornada", "mensagens"]);
    expect(await allowedSections(s.op)).toEqual(["jornada", "mensagens"]);
    await expect(saveAccess(s.op, s.op.userId, ["materiais"])).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("só a administradora altera mensagens; dá para voltar ao original", async () => {
    const s = await setupOrg();
    await saveSystemMessage(s.admin, "sys-frio", { title: "Novo título", body: "Texto novo {nome}" });
    const edited = (await systemMessagesFor(s.admin.organizationId)).find((m) => m.id === "sys-frio")!;
    expect(edited.body).toBe("Texto novo {nome}");
    expect(edited.edited).toBe(true);
    await expect(saveSystemMessage(s.op, "sys-frio", { title: "x", body: "y" })).rejects.toBeInstanceOf(ForbiddenError);
    await resetSystemMessage(s.admin, "sys-frio");
    expect((await systemMessagesFor(s.admin.organizationId)).find((m) => m.id === "sys-frio")!.edited).toBe(false);
    await saveSharedMessage(s.admin, null, { title: "Boas-vindas", body: "Oi!" });
    expect(await listSharedMessages(s.admin)).toHaveLength(1);
  });

  it("jornada traz esteiras por etapa com prazo total", async () => {
    const s = await setupOrg();
    const j = await journeyOverview(s.admin);
    const com = j.find((x) => x.stage === "COMERCIAL")!;
    expect(com.esteiras[0].totalDays).toBeGreaterThan(0);
  });
});

import { DEFAULT_ASSETS } from "@/domain/journey-assets";
import { ESTEIRAS } from "@/domain/esteiras";
import { createClient } from "@/server/services/clients";
import { createLead } from "@/server/services/leads";
import { applyJourneyStage, assetsForJourneyKey, journeyForClient, journeyForLead, listAssets, saveAsset } from "@/server/services/journey";
import { prisma } from "@/server/db";

describe("Jornada com textos padrão", () => {
  it("todo texto padrão aponta para uma tarefa que existe nas esteiras", () => {
    for (const a of DEFAULT_ASSETS) {
      for (const ref of a.refs) {
        const [slug, title] = ref.split("|");
        const found = ESTEIRAS.find((e) => e.slug === slug)?.stages.some((s) => s.tasks.some((t) => t.title === title));
        expect(found, `${a.title} → ${ref}`).toBe(true);
      }
    }
  });

  it("gera as tarefas de uma etapa para o cliente, sem duplicar, e a tarefa traz os textos padrão", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, { legalName: "Cliente Ltda", tradeName: "Cliente", status: "ATIVO", services: [], memberIds: [] });
    const r = await applyJourneyStage(s.admin, { slug: "pre-onboarding", stageIdx: 0, startDate: "2026-12-01", clientId: c.id });
    expect(r.created).toBe(2);
    await expect(applyJourneyStage(s.admin, { slug: "pre-onboarding", stageIdx: 0, startDate: "2026-12-01", clientId: c.id })).rejects.toThrow();
    const task = await prisma.task.findFirstOrThrow({ where: { clientId: c.id, title: { startsWith: "Apresentar o responsável" } } });
    expect(task.dueAt.toISOString().slice(0, 10)).toBe("2026-12-02");
    const assets = await assetsForJourneyKey(s.admin, task.journeyKey);
    expect(assets.length).toBeGreaterThan(0);
    const view = await journeyForClient(s.admin, c.id, "2026-12-01");
    expect(view.find((v) => v.esteira.slug === "pre-onboarding")!.stages[0].generatedCount).toBe(2);
    // concluir a tarefa (pela tela de tarefas) já aparece como concluída na jornada
    await prisma.task.update({ where: { id: task.id }, data: { status: "CONCLUIDA" } });
    const after = await journeyForClient(s.admin, c.id, "2026-12-01");
    const done = after.find((v) => v.esteira.slug === "pre-onboarding")!.stages[0].tasks.filter((t) => t.generated?.status === "CONCLUIDA");
    expect(done).toHaveLength(1);
  });

  it("gera as tarefas da jornada comercial para um lead", async () => {
    const s = await setupOrg();
    const lead = await createLead(s.admin, { companyName: "Lead Ltda", servicesInterest: [] });
    const r = await applyJourneyStage(s.admin, { slug: "jornada-comercial", stageIdx: 0, startDate: "2026-12-01", leadId: lead.id });
    expect(r.created).toBe(4);
    const view = await journeyForLead(s.admin, lead.id, "2026-12-01");
    expect(view).toHaveLength(1);
    expect(view[0].stages[0].generatedCount).toBe(4);
    await expect(applyJourneyStage(s.op, { slug: "jornada-comercial", stageIdx: 1, startDate: "2026-12-01", leadId: lead.id })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("só a administradora edita os padrões", async () => {
    const s = await setupOrg();
    const first = (await listAssets(s.admin))[0];
    await saveAsset(s.admin, first.id, { kind: "MENSAGEM", stage: "COMERCIAL", title: "Novo", body: "Texto", taskRefs: ["jornada-comercial|Primeiro contato com o lead"] });
    expect((await listAssets(s.admin)).find((a) => a.id === first.id)!.title).toBe("Novo");
    await expect(saveAsset(s.op, first.id, { kind: "MENSAGEM", stage: "COMERCIAL", title: "x" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

import { addStructureItem, removeStructureItem, setReview, structureOverview } from "@/server/services/structure";

describe("Estrutura Rosan: validação", () => {
  it("acompanha o que está validado e o que falta, só para a administradora", async () => {
    const s = await setupOrg();
    const before = await structureOverview(s.admin);
    const jornada = before.find((a) => a.id === "jornada")!;
    expect(jornada.items.length).toBeGreaterThanOrEqual(9);
    expect(jornada.validated).toBe(0);
    await setReview(s.admin, "esteira:implantacao", "VALIDADO");
    await setReview(s.admin, "extra:slide-onboarding", "AJUSTAR", "Falta criar");
    const after = await structureOverview(s.admin);
    expect(after.find((a) => a.id === "jornada")!.validated).toBe(1);
    expect(after.find((a) => a.id === "comercial")!.items.find((i) => i.key === "extra:slide-onboarding")!.status).toBe("AJUSTAR");
    await setReview(s.admin, "esteira:implantacao", "PENDENTE");
    expect((await structureOverview(s.admin)).find((a) => a.id === "jornada")!.validated).toBe(0);
    await expect(setReview(s.op, "cultura", "VALIDADO")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(structureOverview(s.gestor)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("Estrutura Rosan: links e itens acrescentados", () => {
  it("guarda o link do slide, aceita itens novos e traz o que um BPO precisa ter", async () => {
    const s = await setupOrg();
    await setReview(s.admin, "extra:slide-apresentacao", "VALIDADO", "", "https://canva.com/slide");
    const com = (await structureOverview(s.admin)).find((a) => a.id === "comercial")!;
    expect(com.items.find((i) => i.key === "extra:slide-apresentacao")!.url).toBe("https://canva.com/slide");
    await expect(setReview(s.admin, "extra:slide-onboarding", "VALIDADO", "", "javascript:alert(1)")).rejects.toThrow();
    await setReview(s.admin, "extra:slide-apresentacao", "PENDENTE", "", "");
    expect((await structureOverview(s.admin)).find((a) => a.id === "bpo-juridico")).toBeTruthy();
    await addStructureItem(s.admin, "bpo-juridico", "Seguro cibernético");
    const ov = await structureOverview(s.admin);
    const novo = ov.find((a) => a.id === "bpo-juridico")!.items.find((i) => i.custom)!;
    expect(novo.title).toBe("Seguro cibernético");
    await expect(addStructureItem(s.admin, "nao-existe", "Teste")).rejects.toThrow();
    await expect(addStructureItem(s.op, "bpo-juridico", "Teste")).rejects.toBeInstanceOf(ForbiddenError);
    await removeStructureItem(s.admin, novo.key.slice(7));
    expect((await structureOverview(s.admin)).find((a) => a.id === "bpo-juridico")!.items.some((i) => i.custom)).toBe(false);
  });
});

import { parseScript, DEFAULT_SCRIPT_BODY } from "@/domain/diagnosis-script";
import { leadScript, saveLeadScript } from "@/server/services/lead-script";

describe("Roteiro da reunião de diagnóstico", () => {
  it("lê o roteiro com 28 itens e guarda marcações e anotações por lead", async () => {
    expect(parseScript(DEFAULT_SCRIPT_BODY).sections.reduce((n, s) => n + s.items.length, 0)).toBe(28);
    const s = await setupOrg();
    const lead = await createLead(s.admin, { companyName: "Lead Roteiro", servicesInterest: [] });
    const a = await leadScript(s.admin, lead.id);
    expect(a.script.sections).toHaveLength(7);
    expect(a.checked).toEqual([]);
    await saveLeadScript(s.admin, lead.id, { checked: ["s0.0", "s1.2", "lixo"], notes: { s1: "Usa planilha", x: "ignorar" }, finalNotes: "Fechar em 7 dias" });
    const b = await leadScript(s.admin, lead.id);
    expect(b.checked).toEqual(["s0.0", "s1.2"]);
    expect(b.notes).toEqual({ s1: "Usa planilha" });
    expect(b.finalNotes).toBe("Fechar em 7 dias");
    await expect(leadScript(s.op, lead.id)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

import { getEsteiraFor, saveEsteiraText } from "@/server/services/esteiras";
import { stagesToText, textToStages } from "@/domain/esteiras";

describe("Editar a esteira atualiza tudo que depende dela", () => {
  it("renomear e reordenar tarefas mantém os textos padrão e as tarefas já geradas ligadas", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, { legalName: "Prop Ltda", tradeName: "Prop", status: "ATIVO", services: [], memberIds: [] });
    await applyJourneyStage(s.admin, { slug: "pre-onboarding", stageIdx: 0, startDate: "2026-12-01", clientId: c.id });
    await listAssets(s.admin);
    const e = (await getEsteiraFor(s.admin.organizationId, "pre-onboarding"))!;
    // renomeia a 2ª tarefa da 1ª etapa e depois troca a ordem das duas
    const stages = structuredClone(e.stages);
    stages[0].tasks[1].title = "Boas-vindas, cronograma e checklist";
    await saveEsteiraText(s.admin, "pre-onboarding", stagesToText(stages));
    stages[0].tasks.reverse();
    await saveEsteiraText(s.admin, "pre-onboarding", stagesToText(stages));
    expect(textToStages(stagesToText(stages))[0].tasks[0].title).toBe("Boas-vindas, cronograma e checklist");
    // tarefa gerada acompanha a posição nova
    const t = await prisma.task.findFirstOrThrow({ where: { clientId: c.id, title: { startsWith: "Apresentar o responsável" } } });
    expect(t.journeyKey).toBe("pre-onboarding:0:0");
    // texto padrão segue a tarefa renomeada
    const view = await journeyForClient(s.admin, c.id, "2026-12-01");
    const first = view.find((v) => v.esteira.slug === "pre-onboarding")!.stages[0].tasks[0];
    expect(first.title).toBe("Boas-vindas, cronograma e checklist");
    expect(first.generated?.id).toBe(t.id);
    expect(first.assets.length).toBeGreaterThan(0);
    // permissão
    await expect(saveEsteiraText(s.op, "pre-onboarding", stagesToText(stages))).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("Roteiro na tarefa Reunião de diagnóstico financeiro", () => {
  it("o roteiro fica ligado só a essa tarefa e aparece na jornada do lead", async () => {
    const s = await setupOrg();
    const lead = await createLead(s.admin, { companyName: "Lead Jornada", servicesInterest: [] });
    await leadScript(s.admin, lead.id);
    const view = await journeyForLead(s.admin, lead.id, "2026-12-01");
    const tasks = view.find((v) => v.esteira.slug === "jornada-comercial")!.stages.flatMap((st) => st.tasks);
    const com = tasks.filter((t) => t.assets.some((a) => a.title === "Roteiro da reunião de diagnóstico"));
    expect(com.map((t) => t.title)).toEqual(["Reunião de diagnóstico financeiro"]);
  });
});

describe("Roteiro antigo", () => {
  it("troca o rascunho antigo pelo roteiro novo, sem duplicar", async () => {
    const s = await setupOrg();
    await listAssets(s.admin);
    await prisma.journeyAsset.deleteMany({ where: { organizationId: s.admin.organizationId, title: "Roteiro da reunião de diagnóstico" } });
    await prisma.journeyAsset.create({ data: { organizationId: s.admin.organizationId, kind: "DOCUMENTO", title: "Roteiro do diagnóstico financeiro", body: "rascunho", stage: "COMERCIAL", taskRefs: ["jornada-comercial|Reunião de diagnóstico financeiro", "jornada-comercial|Levantar informações para a proposta"], position: 0 } });
    const all = await listAssets(s.admin);
    const roteiros = all.filter((a) => a.title.includes("diagnóstico") && a.title.startsWith("Roteiro"));
    expect(roteiros.map((a) => a.title)).toEqual(["Roteiro da reunião de diagnóstico"]);
    expect(roteiros[0].taskRefs).toEqual(["jornada-comercial|Reunião de diagnóstico financeiro"]);
    expect(roteiros[0].body).toContain("## 1. Abertura");
  });
});

import { setStageStart } from "@/server/services/journey";

describe("Data de início por etapa", () => {
  it("cada etapa guarda a sua data, os prazos contam dela e dá para refazer os abertos", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, { legalName: "Data Ltda", tradeName: "Data", status: "ATIVO", services: [], memberIds: [] });
    await applyJourneyStage(s.admin, { slug: "implantacao", stageIdx: 0, startDate: "2026-12-07", clientId: c.id });
    const v1 = await journeyForClient(s.admin, c.id, "2026-12-01");
    const st = v1.find((v) => v.esteira.slug === "implantacao")!.stages;
    expect(st[0].startSaved).toBe(true);
    expect(st[0].startDate).toBe("2026-12-07");
    expect(st[1].startSaved).toBe(false);
    // "Sem. 1" = dia 6 depois do início (07/12 + 6 = 13/12, domingo → segunda 14/12)
    expect(st[0].tasks[0].dueDate).toBe("2026-12-14");
    await setStageStart(s.admin, { slug: "implantacao", stageIdx: 0, startDate: "2026-12-14", clientId: c.id, recalc: true });
    const v2 = await journeyForClient(s.admin, c.id, "2026-12-01");
    expect(v2.find((v) => v.esteira.slug === "implantacao")!.stages[0].tasks[0].dueDate).toBe("2026-12-21");
    const task = await prisma.task.findFirstOrThrow({ where: { clientId: c.id, journeyKey: "implantacao:0:0" } });
    expect(task.dueAt!.toISOString().slice(0, 10)).toBe("2026-12-21");
    await expect(setStageStart(s.op, { slug: "implantacao", stageIdx: 0, startDate: "2026-12-14", clientId: c.id, recalc: false })).rejects.toBeInstanceOf(ForbiddenError);
  });
});
