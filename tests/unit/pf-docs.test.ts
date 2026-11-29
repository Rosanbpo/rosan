import { describe, expect, it } from "vitest";
import { applyChanges, filledCount } from "@/domain/pf-docs";
import { ROTEIRO_1 } from "@/domain/pf-docs/roteiro1";

describe("motor de documentos", () => {
  it("aceita só chaves do modelo e valida os tipos", () => {
    const { next, changed } = applyChanges(
      ROTEIRO_1,
      {},
      {
        e1_notas: "olá",
        inexistente: "x",
        "e8_check.0": true,
        "e8_check.99": true,
        "e8_check.1": "sim",
        "o:e1_preocupacao": "ESTIMADA",
        "o:e1_prioridade": "INVALIDA",
      },
    );
    expect(next).toMatchObject({
      e1_notas: "olá",
      "e8_check.0": true,
      "o:e1_preocupacao": "ESTIMADA",
    });
    expect(next["inexistente"]).toBeUndefined();
    expect(next["e8_check.99"]).toBeUndefined();
    expect(next["e8_check.1"]).toBeUndefined();
    expect(changed.map((c) => c.key).sort()).toEqual(
      ["e1_notas", "e8_check.0", "o:e1_preocupacao", "o:e1_prioridade"]
        .filter((k) => k !== "o:e1_prioridade")
        .sort(),
    );
  });
  it("limpa tabelas: só colunas do modelo, limite de linhas e sem alteração repetida", () => {
    const rows = [
      { fonte: "Salário", valor: "3000", _o: "DECLARADA", hack: "x" },
      { fonte: "Extra", _o: "XYZ" },
    ];
    const a = applyChanges(ROTEIRO_1, {}, { e2_renda: rows });
    expect(a.next.e2_renda).toEqual([
      { fonte: "Salário", valor: "3000", _o: "DECLARADA" },
      { fonte: "Extra" },
    ]);
    const b = applyChanges(ROTEIRO_1, a.next, { e2_renda: a.next.e2_renda });
    expect(b.changed).toHaveLength(0);
    const many = applyChanges(
      ROTEIRO_1,
      {},
      { e2_renda: Array.from({ length: 500 }, () => ({ fonte: "x" })) },
    );
    expect((many.next.e2_renda as unknown[]).length).toBe(100);
  });
  it("conta campos com conteúdo", () => {
    expect(filledCount(ROTEIRO_1, {}).filled).toBe(0);
    expect(
      filledCount(ROTEIRO_1, {
        e1_notas: "a",
        "e8_check.0": true,
        e2_renda: [{ fonte: "x" }],
      }).filled,
    ).toBe(3);
  });
  it("modelo tem as 9 etapas e o registro final", () => {
    expect(ROTEIRO_1.sections.map((s) => s.id)).toEqual([
      "cab",
      "e1",
      "e2",
      "e3",
      "e4",
      "e5",
      "e6",
      "e7",
      "e8",
      "e9",
      "final",
    ]);
  });
});
