import { describe, expect, it } from "vitest";
import { ALL_QUESTIONS, missingQuestions, readAnswers, toColumns, type Answers } from "@/domain/diagnosis-form";

const full = (): Record<string, unknown> => {
  const r: Record<string, unknown> = {};
  for (const q of ALL_QUESTIONS) {
    r[q.key] = q.type === "number" ? "5" : q.type === "money" ? "50.000,00" : q.type === "yesno" ? "Sim" : q.type === "radio" ? q.options![0] : q.type === "checks" ? [q.options![0]] : q.type === "email" ? "a@b.com" : q.type === "tel" ? "11999998888" : "texto";
  }
  return r;
};

describe("diagnóstico completo", () => {
  it("formulário completo não tem pendências", () => expect(missingQuestions(readAnswers(full()))).toEqual([]));
  it("toda pergunta é obrigatória", () => {
    for (const q of ALL_QUESTIONS) {
      const r = full();
      delete r[q.key];
      expect(missingQuestions(readAnswers(r)).map((m) => m.key)).toEqual([q.key]);
    }
  });
  it("zero é resposta válida, vazio não", () => {
    const r = full(); r.cardsCount = "0";
    expect(missingQuestions(readAnswers(r))).toEqual([]);
    r.cardsCount = "";
    expect(missingQuestions(readAnswers(r)).map((m) => m.key)).toEqual(["cardsCount"]);
  });
  it("Outro exige o texto", () => {
    const r = full(); r.howFound = "Outro";
    expect(missingQuestions(readAnswers(r)).map((m) => m.key)).toEqual(["howFound"]);
    r.howFoundOther = "Evento";
    expect(missingQuestions(readAnswers(r))).toEqual([]);
  });
  it("converte para os campos da precificação", () => {
    const a: Answers = readAnswers({ ...full(), regime: "Lucro Presumido", employeesClt: "3", employeesPj: "2", payablesCount: "40", salesCount: "60", revenue: "120.000,50", sellsCard: "Não", sellsOnline: "Não", machinesCount: "0", cardsCount: "0", banks: "Nenhum", onlinePlatforms: "Nenhuma", erpName: "Omie", books: "Desorganizado" });
    const c = toColumns(a);
    expect(c).toMatchObject({ regime: "PRESUMIDO", employees: 5, entries: 100, revenue: 120000.5, books: "DESORGANIZADA", cardsAndMarketplaces: false, banks: null, platforms: "Omie", wantsReports: false });
  });
});

describe("serviços marcados", () => {
  it("vários serviços ligam os relatórios", () => {
    const a = readAnswers({ ...full(), services: ["Contas a pagar", "Relatórios (inadimplentes, contas a pagar, DRE e fluxo de caixa)"] });
    expect(a.services).toHaveLength(2);
    expect(toColumns(a).wantsReports).toBe(true);
  });
});

describe("extras da precificação a partir das respostas", () => {
  it("converte serviços e volumes em pricingExtra", () => {
    const c = toColumns({ invoicesCount: "40", boletosCount: "25", cardsCount: "2", machinesCount: "1", services: ["Relatórios (inadimplentes, contas a pagar, DRE e fluxo de caixa)", "Reunião mensal de análise dos resultados"], erpName: "Omie" });
    expect(c.pricingExtra).toMatchObject({ invoices: 40, boletos: 25, cards: 2, platforms: 1, reports: "FULL", meeting: "ONLINE", erp: "Omie" });
  });
});

describe("CNPJ opcional para quem ainda não abriu a empresa", () => {
  const base: Answers = Object.fromEntries(ALL_QUESTIONS.map((q) => [q.key, q.type === "checks" ? [q.options![0]] : q.type === "radio" ? q.options![0] : q.type === "yesno" ? "Não" : q.type === "email" ? "a@b.com" : q.type === "tel" ? "11999998888" : q.type === "number" ? "1" : q.type === "money" ? "1000,00" : "x"]));
  it("sem CNPJ não pede o número", () => {
    const a: Answers = { ...base, hasCnpj: "Ainda não tenho CNPJ", cnpj: "" };
    expect(missingQuestions(a).map((q) => q.key)).not.toContain("cnpj");
  });
  it("com CNPJ o número é obrigatório", () => {
    const a: Answers = { ...base, hasCnpj: "Sim, já tenho CNPJ", cnpj: "" };
    expect(missingQuestions(a).map((q) => q.key)).toContain("cnpj");
  });
  it("não repete pergunta", () => {
    const keys = ALL_QUESTIONS.map((q) => q.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
