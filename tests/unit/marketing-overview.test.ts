import { describe, expect, it } from "vitest";
import { summarize, weekStart, type OverviewItem } from "@/domain/marketing-overview";

const it_ = (o: Partial<OverviewItem> & { id: string }): OverviewItem => ({ title: o.id, status: "IDEIA", format: "CARROSSEL", approved: false, scheduled: false, publishTime: "12:00", date: null, ...o });

describe("visão geral do Marketing", () => {
  it("semana começa na segunda", () => {
    expect(weekStart("2026-12-01")).toBe("2026-11-30"); // terça
    expect(weekStart("2026-11-29")).toBe("2026-11-23"); // domingo
  });
  it("conta cada situação a partir dos dados reais", () => {
    const s = summarize(
      [
        it_({ id: "a", date: "2026-12-01", status: "PRODUCAO" }),
        it_({ id: "b", date: "2026-12-02", status: "PRONTO", approved: true }),
        it_({ id: "c", date: "2026-12-03", status: "PRONTO", approved: true, scheduled: true }),
        it_({ id: "d", date: "2026-11-27", status: "PUBLICADO", approved: true }),
        it_({ id: "e", date: "2026-11-25", status: "PRODUCAO" }),
        it_({ id: "f", status: "IDEIA" }),
      ],
      "2026-12-01",
    );
    expect(s.planned).toBe(3);
    expect(s.inProduction).toBe(2);
    expect(s.ready).toBe(1);
    expect(s.scheduled).toBe(1);
    expect(s.published).toBe(1);
    expect(s.late.map((i) => i.id)).toEqual(["e"]);
    expect(s.ideasBank.map((i) => i.id)).toEqual(["f"]);
    expect(s.next?.id).toBe("a");
  });
});
