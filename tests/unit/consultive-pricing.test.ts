import { describe, expect, it } from "vitest";
import { analyze, chargedHourRate, DEFAULT_TIMES, recommend, type Diagnosis } from "@/domain/consultive-pricing";

const a = { minimumWage: 1621, hourCost: 40, overheadPct: 15, taxPct: 6 };
const d: Diagnosis = { regime: "SIMPLES", revenue: 80_000, bankAccounts: 2, statementLines: 600, entries: 200, employees: 3, inventory: false, multiCnpj: false, cardsAndMarketplaces: false, books: "ORGANIZADA", catchUpMonths: 0, wantsReports: true };

describe("precificação consultiva", () => {
  it("calcula a hora cobrada", () => expect(chargedHourRate(1621)).toBe(73.68));
  it("soma conciliação, lançamentos, folha e relatórios", () => {
    // 2*90 + 600*11/60 = 290; + 600 + 30 + 120 = 1040
    expect(analyze(d, a).minutes).toBe(1040);
  });
  it("recomenda ao menos o piso e o mínimo sustentável, com premium 20% acima", () => {
    const an = analyze(d, a);
    const r = recommend(d, an, a);
    expect(r.recommended).toBeGreaterThanOrEqual(r.floor);
    expect(r.recommended).toBeGreaterThanOrEqual(r.minimum);
    expect(r.premium).toBeGreaterThanOrEqual(r.recommended * 1.19);
    expect(r.margin(r.recommended)).toBeGreaterThan(0);
  });
  it("complexidade e risco sobem com desorganização", () => {
    const base = analyze(d, a);
    const bad = analyze({ ...d, books: "DESORGANIZADA", catchUpMonths: 4 }, a);
    expect(bad.complexity).toBeGreaterThan(base.complexity);
    expect(bad.risk).toBeGreaterThan(base.risk);
  });
});

import { checkVolume } from "@/domain/consultive-pricing";
describe("acompanhamento de movimentação", () => {
  const base: Diagnosis = { regime: "SIMPLES", revenue: 80_000, bankAccounts: 2, statementLines: 600, entries: 200, employees: 3, inventory: false, multiCnpj: false, cardsAndMarketplaces: false, books: "ORGANIZADA", catchUpMonths: 0, wantsReports: true };
  const as = { minimumWage: 1621, hourCost: 40, overheadPct: 15, taxPct: 6 };
  it("mesmo volume fica ok", () => expect(checkVolume(base, { statementLines: 600, entries: 200 }, as, 2440).level).toBe("ok"));
  it("volume 50% maior pede reajuste e sugere valor", () => {
    const r = checkVolume(base, { statementLines: 900, entries: 300 }, as, 2440);
    expect(r.level).toBe("reajustar");
    expect(r.growth).toBeCloseTo(0.5, 1);
    expect(r.suggestedFee).not.toBeNull();
  });
});

describe("análise por serviço (custos e tempos editáveis)", () => {
  const base = { regime: "SIMPLES" as const, revenue: 50000, bankAccounts: 1, statementLines: 300, entries: 100, employees: 0, inventory: false, multiCnpj: false, cardsAndMarketplaces: false, books: "ORGANIZADA" as const, catchUpMonths: 0, wantsReports: false };
  const pa = { minimumWage: 1621, hourCost: null, overheadPct: 15, taxPct: 6 };
  it("soma as horas do detalhamento aplicando o fator", () => {
    const an = analyze(base, pa);
    const sum = an.breakdown.reduce((s, r) => s + r.minutes, 0);
    expect(an.minutes).toBe(Math.round(sum * an.factor));
  });
  it("serviços extras aumentam as horas", () => {
    const more = analyze({ ...base, extra: { invoices: 40, boletos: 30, meeting: "ONLINE" } }, pa);
    expect(more.minutes).toBeGreaterThan(analyze(base, pa).minutes);
    expect(more.breakdown.length).toBeGreaterThan(analyze(base, pa).breakdown.length);
  });
  it("respeita os tempos configurados", () => {
    const slow = analyze(base, { ...pa, times: { ...DEFAULT_TIMES, bankAccountMin: 180 } });
    expect(slow.minutes).toBeGreaterThan(analyze(base, pa).minutes);
  });
  it("soma o custo do sistema só quando escolhido", () => {
    expect(analyze(base, { ...pa, systemCost: 100 }).realCost).toBeCloseTo(analyze(base, pa).realCost + 100, 2);
  });
});
