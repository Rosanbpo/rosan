import { describe, expect, it } from "vitest";
import { buildNotes, diagnosticoSchema, samePhone, todayDate } from "@/server/services/diagnostico-lead";

const base = { id: "d1", nome: "Ana", empresa: "Padaria X", whatsapp: "(11) 99999-0000", email: "ana@x.com", pontuacao: 22, classificacao: "Atenção", pontosAtencao: ["Fluxo de caixa", "Conciliação"], data: "02/12/2026", horario: "13:40" };

describe("diagnóstico → lead", () => {
  it("monta as notas no formato combinado", () => {
    expect(buildNotes(diagnosticoSchema.parse(base))).toBe("Diagnóstico gratuito em 02/12/2026 13:40 — 22/40 (Atenção). Pontos de atenção: Fluxo de caixa; Conciliação.");
  });
  it("limita a 3 pontos e exige campos", () => {
    expect(diagnosticoSchema.safeParse({ ...base, pontosAtencao: ["a", "b", "c", "d"] }).success).toBe(false);
    expect(diagnosticoSchema.safeParse({ ...base, nome: "" }).success).toBe(false);
  });
  it("reconhece o mesmo telefone em formatos diferentes", () => {
    expect(samePhone("(11) 99999-0000", "+55 11 99999-0000")).toBe(true);
    expect(samePhone("11 99999-0000", "11 98888-0000")).toBe(false);
  });
  it("usa a data de hoje no fuso de São Paulo", () => {
    expect(todayDate(new Date("2026-12-03T01:00:00Z"), "America/Sao_Paulo").toISOString()).toBe("2026-12-02T00:00:00.000Z");
  });
});

describe("respostas do diagnóstico", () => {
  it("aceita lista ou objeto e normaliza", async () => {
    const { normalizeAnswers } = await import("@/server/services/diagnostico-lead");
    const a = diagnosticoSchema.parse({ ...base, respostas: [{ pergunta: "Separa as contas?", resposta: "Não" }] });
    const b = diagnosticoSchema.parse({ ...base, respostas: { "Separa as contas?": "Não", "Tem fluxo de caixa?": 2 } });
    expect(normalizeAnswers(a.respostas)).toEqual([{ pergunta: "Separa as contas?", resposta: "Não" }]);
    expect(normalizeAnswers(b.respostas)).toEqual([{ pergunta: "Separa as contas?", resposta: "Não" }, { pergunta: "Tem fluxo de caixa?", resposta: "2" }]);
  });
});
