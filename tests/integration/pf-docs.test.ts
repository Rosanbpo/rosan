import { beforeEach, describe, expect, it, vi } from "vitest";
import { ValidationError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { createClient } from "@/server/services/clients";
import {
  completeDocument,
  getDocument,
  reopenDocument,
  saveDocumentChanges,
} from "@/server/services/pf-docs";
import {
  generateIntakeLink,
  savePublicAnswers,
  completePublicIntake,
} from "@/server/services/pf-intake";
import { getPfJourney } from "@/server/services/pf-journey";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
beforeEach(resetDb);

async function pf(
  s: Awaited<ReturnType<typeof setupOrg>>,
  name = "Maria Souza",
) {
  return createClient(s.admin, {
    legalName: name,
    tradeName: name,
    status: "ATIVO",
    services: [],
    serviceLines: ["CONSULTORIA_PF"],
    memberIds: [],
  });
}

describe("Roteiro da 1ª reunião (motor de documentos)", () => {
  it("abre com o cliente, traz o formulário como referência e a renda declarada", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    const { token } = await generateIntakeLink(s.admin, c.id);
    await savePublicAnswers(token, {
      q1: "Maria",
      q9: "Salário de professora",
      q10: "Fixa",
      q11: "3000",
      q33: "Organizar",
    });
    await completePublicIntake(token);
    const v = await getDocument(s.admin, c.id, "ROTEIRO_1");
    expect(v.doc.version).toBe(1);
    expect(v.doc.values.cliente).toBe("Maria Souza");
    expect(v.intake.refs.q33.value).toBe("Organizar");
    expect(v.doc.values.e2_renda).toEqual([
      {
        fonte: "Salário de professora",
        valor: "3000",
        freq: "Fixa",
        data: "",
        _o: "DECLARADA",
      },
    ]);
    // abrir de novo não duplica nem recarrega por cima
    await saveDocumentChanges(s.admin, c.id, v.doc.id, {
      e2_renda: [{ fonte: "Salário", valor: "3200", _o: "CONFIRMADA" }],
    });
    const again = await getDocument(s.admin, c.id, "ROTEIRO_1");
    expect(again.doc.values.e2_renda).toEqual([
      { fonte: "Salário", valor: "3200", _o: "CONFIRMADA" },
    ]);
    expect(await prisma.pfDocument.count()).toBe(1);
  });

  it("salva aos poucos, registra quem alterou e ignora o que não é do modelo", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    const v = await getDocument(s.admin, c.id, "ROTEIRO_1");
    await saveDocumentChanges(s.admin, c.id, v.doc.id, {
      e1_notas: "Cliente tensa",
      "e8_check.0": true,
      bobagem: "x",
    });
    await saveDocumentChanges(s.admin, c.id, v.doc.id, {
      e3_fixas: [{ despesa: "Moradia", valor: "1000" }],
    });
    const r = await getDocument(s.admin, c.id, "ROTEIRO_1");
    expect(r.doc.values).toMatchObject({
      e1_notas: "Cliente tensa",
      "e8_check.0": true,
    });
    expect(r.doc.values.bobagem).toBeUndefined();
    expect(r.revisions).toHaveLength(2);
    expect(r.doc.updatedBy).toBeTruthy();
    expect(
      (
        await saveDocumentChanges(s.admin, c.id, v.doc.id, {
          e1_notas: "Cliente tensa",
        })
      ).changed,
    ).toBe(0);
  });

  it("só conclui por ação da gestora, com a data da reunião, e atualiza a jornada", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    const v = await getDocument(s.admin, c.id, "ROTEIRO_1");
    await saveDocumentChanges(s.admin, c.id, v.doc.id, {
      e1_notas: "tudo preenchido",
    });
    await expect(
      completeDocument(s.admin, c.id, v.doc.id),
    ).rejects.toBeInstanceOf(ValidationError);
    await saveDocumentChanges(s.admin, c.id, v.doc.id, {
      data: "2026-12-02",
      horario: "14:30",
      f_segunda: "2026-12-16",
    });
    await completeDocument(s.admin, c.id, v.doc.id);
    const j = await getPfJourney(s.admin, c.id);
    const r1 = j!.meetings.find((m) => m.kind === "REUNIAO_1")!;
    const r2 = j!.meetings.find((m) => m.kind === "REUNIAO_2")!;
    expect(r1).toMatchObject({
      status: "REALIZADA",
      doneOn: "2026-12-02",
      plannedTime: "14:30",
    });
    expect(r2).toMatchObject({ status: "PREVISTA", plannedOn: "2026-12-16" });
    expect(j!.startDate).toBe("2026-12-02");
    expect(j!.status).toBe("SEGUNDA_REUNIAO_AGENDADA");
    await expect(
      saveDocumentChanges(s.admin, c.id, v.doc.id, { e1_notas: "x" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("reabrir cria nova versão e preserva a concluída", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    const v = await getDocument(s.admin, c.id, "ROTEIRO_1");
    await saveDocumentChanges(s.admin, c.id, v.doc.id, {
      data: "2026-12-02",
      e1_notas: "original",
    });
    await completeDocument(s.admin, c.id, v.doc.id);
    expect(await reopenDocument(s.admin, c.id, v.doc.id)).toBe(2);
    const latest = await getDocument(s.admin, c.id, "ROTEIRO_1");
    expect(latest.doc.version).toBe(2);
    await saveDocumentChanges(s.admin, c.id, latest.doc.id, {
      e1_notas: "revisado",
    });
    const old = await getDocument(s.admin, c.id, "ROTEIRO_1", 1);
    expect(old.doc.values.e1_notas).toBe("original");
    expect(old.isLatest).toBe(false);
    expect(latest.versions).toHaveLength(2);
  });

  it("isola documentos entre clientes e exige serviço PF", async () => {
    const s = await setupOrg();
    const c1 = await pf(s, "Um");
    const c2 = await pf(s, "Dois");
    const d1 = await getDocument(s.admin, c1.id, "ROTEIRO_1");
    await getDocument(s.admin, c2.id, "ROTEIRO_1");
    await saveDocumentChanges(s.admin, c1.id, d1.doc.id, { e1_notas: "do Um" });
    // o documento do cliente 1 não pode ser alterado usando o cliente 2
    await expect(
      saveDocumentChanges(s.admin, c2.id, d1.doc.id, { e1_notas: "invasão" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(
      (await getDocument(s.admin, c2.id, "ROTEIRO_1")).doc.values.e1_notas,
    ).toBeUndefined();
    const bpo = await createClient(s.admin, {
      legalName: "Emp",
      tradeName: "Emp",
      status: "ATIVO",
      services: [],
      serviceLines: ["BPO_FINANCEIRO"],
      memberIds: [],
    });
    await expect(
      getDocument(s.admin, bpo.id, "ROTEIRO_1"),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      getDocument(s.admin, c1.id, "NAO_EXISTE"),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("Planejamento Financeiro Pessoal (modelo da Rosan)", () => {
  it("abre com cliente e responsável, salva tabelas e conclui sem mexer na jornada", async () => {
    const s = await setupOrg();
    const c = await pf(s, "Ana Lima");
    const v = await getDocument(s.admin, c.id, "PLANEJAMENTO");
    expect(v.doc.values).toMatchObject({ cliente: "Ana Lima", responsavel: "Roberta Santana" });
    await saveDocumentChanges(s.admin, c.id, v.doc.id, {
      s1_direcionamento: "Quitar o cartão",
      s2_resumo: [{ indicador: "Renda mensal total", valor: "5000" }],
      s9_objetivos: [{ objetivo: "Reserva", prioridade: "Alta", necessario: "9000", prazo: "2027-06-01", mensal: "750" }],
      campo_inexistente: "x",
    });
    const r = await getDocument(s.admin, c.id, "PLANEJAMENTO");
    expect(r.doc.values.s1_direcionamento).toBe("Quitar o cartão");
    expect((r.doc.values.s9_objetivos as { objetivo: string }[])[0]!.objetivo).toBe("Reserva");
    expect(r.doc.values.campo_inexistente).toBeUndefined();
    await completeDocument(s.admin, c.id, v.doc.id);
    expect((await getDocument(s.admin, c.id, "PLANEJAMENTO")).doc.completedAt).toBeTruthy();
  });
});
