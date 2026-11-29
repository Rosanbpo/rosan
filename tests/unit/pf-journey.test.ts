import { describe, expect, it } from "vitest";
import {
  PF_CONTINUITY,
  PF_STAGES,
  PF_STATUSES,
  addDaysIso,
  addMonthsIso,
  pfAlerts,
  pfDeadlines,
  pfProgress,
  stageOfStatus,
  stageStatusFromItems,
  statusForContinuity,
} from "@/domain/pf-journey";

describe("jornada PF", () => {
  it("tem 16 status, 9 etapas e 5 opções de continuidade", () => {
    expect(PF_STATUSES).toHaveLength(16);
    expect(PF_STAGES.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(PF_CONTINUITY).toHaveLength(5);
  });
  it("calcula fim dos 30 dias e do bônus de 3 meses", () => {
    expect(
      pfDeadlines({ startDate: "2026-12-01", appBonusStart: "2026-11-30" }),
    ).toEqual({ endDate: "2026-12-31", appBonusEnd: "2027-02-28" });
    expect(pfDeadlines({})).toEqual({ endDate: null, appBonusEnd: null });
    expect(addDaysIso("2026-02-20", 30)).toBe("2026-03-22");
    expect(addMonthsIso("2026-11-30", 3)).toBe("2027-02-28");
  });
  it("mapeia status para etapa e continuidade para status", () => {
    expect(stageOfStatus("NOVO_INTERESSADO")).toBe(0);
    expect(stageOfStatus("EXECUCAO_EM_ANDAMENTO")).toBe(6);
    expect(stageOfStatus("ATIVO_ACOMPANHAMENTO")).toBe(9);
    expect(statusForContinuity("SEGUIR_SOZINHO")).toBe("ATIVO_APLICATIVO");
    expect(statusForContinuity("ACOMPANHAMENTO_MENSAL")).toBe(
      "ATIVO_ACOMPANHAMENTO",
    );
    expect(statusForContinuity("INTERESSE")).toBe("AGUARDANDO_DECISAO");
    expect(statusForContinuity("ENCERROU")).toBe("ENCERRADA");
    expect(statusForContinuity("NAO_DESEJA")).toBe("ENCERRADA");
  });
  it("deriva a situação da etapa pelos itens e o progresso", () => {
    const n = PF_STAGES[0].items.length;
    expect(stageStatusFromItems(1, [])).toBe("NAO_INICIADA");
    expect(stageStatusFromItems(1, ["1.0"])).toBe(
      n === 1 ? "CONCLUIDA" : "EM_ANDAMENTO",
    );
    expect(
      stageStatusFromItems(
        1,
        PF_STAGES[0].items.map((_, i) => `1.${i}`),
      ),
    ).toBe("CONCLUIDA");
    expect(
      pfProgress([
        { status: "CONCLUIDA" },
        { status: "EM_ANDAMENTO" },
        { status: "CONCLUIDA" },
      ]),
    ).toMatchObject({ done: 2, total: 9, pct: 22 });
  });
  it("gera alertas de reunião, etapa, prazo e ação sem inventar datas", () => {
    const base = {
      today: "2026-12-20",
      status: "EXECUCAO_EM_ANDAMENTO" as const,
      endDate: null,
      meetings: [],
      stages: [],
      actions: [],
    };
    expect(pfAlerts(base)).toEqual([]);
    const kinds = (o: Partial<Parameters<typeof pfAlerts>[0]>): string[] =>
      pfAlerts({ ...base, ...o }).map((a) => a.kind);
    expect(
      kinds({
        meetings: [
          { kind: "REUNIAO_2", status: "PREVISTA", plannedOn: "2026-12-10" },
        ],
      }),
    ).toEqual(["reuniao_atrasada"]);
    expect(
      kinds({
        meetings: [
          { kind: "REUNIAO_2", status: "REALIZADA", plannedOn: "2026-12-10" },
        ],
      }),
    ).toEqual([]);
    expect(kinds({ stages: [{ stage: 4, status: "PENDENTE" }] })).toEqual([
      "etapa_pendente",
    ]);
    expect(kinds({ endDate: "2026-12-25" })).toEqual(["prazo"]);
    expect(kinds({ endDate: "2026-12-15" })).toEqual(["prazo"]);
    expect(kinds({ endDate: "2027-01-30" })).toEqual([]);
    expect(
      kinds({ actions: [{ status: "PENDENTE", dueOn: "2026-12-01" }] }),
    ).toEqual(["acao_atrasada"]);
    expect(
      kinds({ actions: [{ status: "CONCLUIDA", dueOn: "2026-12-01" }] }),
    ).toEqual([]);
  });
});
