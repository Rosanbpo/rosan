import { describe, expect, it } from "vitest";
import { clientFlow } from "@/domain/client-flow";
import { dueDateOf, dueMonths } from "@/domain/receivables";

describe("vencimento e inadimplência", () => {
  it("usa o último vencimento do mês e respeita meses curtos", () => {
    expect(dueDateOf("2026-11", 10, 25)).toBe("2026-11-25");
    expect(dueDateOf("2026-02", 31, null)).toBe("2026-02-28");
    expect(dueDateOf("2026-11", null, null)).toBe("2026-11-10");
  });
  it("só considera vencido depois do dia e a partir do início do contrato", () => {
    expect(dueMonths("2026-12-10", null, 10, null, 3)).toEqual(["2026-11"]);
    expect(dueMonths("2026-12-11", null, 10, null, 3)).toEqual(["2026-11", "2026-12"]);
    expect(dueMonths("2027-02-20", "2026-12", 10, null, 6)).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(dueMonths("2026-11-29", null, 10, null, 6)).toEqual(["2026-11"]);
  });
});

describe("situação do cliente", () => {
  it("deriva de abertas, atrasadas e aguardando", () => {
    expect(clientFlow({ open: 0, overdue: 0, waiting: 0 })).toBe("CONCLUIDO");
    expect(clientFlow({ open: 3, overdue: 1, waiting: 0 })).toBe("PENDENTE");
    expect(clientFlow({ open: 3, overdue: 0, waiting: 2 })).toBe("PENDENTE");
    expect(clientFlow({ open: 3, overdue: 0, waiting: 0 })).toBe("EM_ANDAMENTO");
  });
});
