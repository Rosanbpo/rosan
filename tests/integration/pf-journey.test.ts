import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PF_STAGES } from "@/domain/pf-journey";
import { ValidationError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { createClient } from "@/server/services/clients";
import {
  deletePfAction,
  deletePfMeeting,
  getPfJourney,
  inviteToRosanLife,
  listPfClients,
  savePfAction,
  savePfDates,
  savePfMeeting,
  savePfProfile,
  savePfStage,
  setPfContinuity,
  setPfStatus,
  togglePfItem,
} from "@/server/services/pf-journey";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
beforeEach(resetDb);

async function pfClient(
  s: Awaited<ReturnType<typeof setupOrg>>,
  lines: string[] = ["CONSULTORIA_PF"],
) {
  return createClient(s.admin, {
    legalName: "Maria Souza",
    tradeName: "Maria Souza",
    status: "ATIVO",
    services: [],
    serviceLines: lines,
    memberIds: [],
  });
}

describe("jornada da Consultoria PF", () => {
  it("cliente só BPO não tem jornada PF e não pode editá-la", async () => {
    const s = await setupOrg();
    const c = await pfClient(s, ["BPO_FINANCEIRO"]);
    expect(await getPfJourney(s.admin, c.id)).toBeNull();
    await expect(
      setPfStatus(s.admin, c.id, "AGUARDANDO_CONTRATACAO"),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("começa em Novo interessado e calcula os prazos", async () => {
    const s = await setupOrg();
    const c = await pfClient(s);
    const j = await getPfJourney(s.admin, c.id);
    expect(j?.status).toBe("NOVO_INTERESSADO");
    await savePfDates(s.admin, c.id, {
      startDate: "2026-12-01",
      appBonusStart: "2026-12-10",
    });
    const after = await getPfJourney(s.admin, c.id);
    expect(after?.endDate).toBe("2026-12-31");
    expect(after?.appBonusEnd).toBe("2027-03-10");
  });

  it("recusa datas inválidas e reunião 2 antes da reunião 1", async () => {
    const s = await setupOrg();
    const c = await pfClient(s);
    await expect(
      savePfDates(s.admin, c.id, { startDate: "31/02/2026" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await savePfMeeting(s.admin, c.id, {
      kind: "REUNIAO_1",
      status: "REALIZADA",
      plannedOn: "2026-12-20",
      doneOn: "2026-12-20",
    });
    await expect(
      savePfMeeting(s.admin, c.id, {
        kind: "REUNIAO_2",
        status: "PREVISTA",
        plannedOn: "2026-12-10",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("cria as 9 etapas e a Reunião 1 define o início dos 30 dias só na primeira vez", async () => {
    const s = await setupOrg();
    const c = await pfClient(s);
    const j = await getPfJourney(s.admin, c.id);
    expect(j?.stages).toHaveLength(9);
    expect(j?.progress).toMatchObject({ done: 0, total: 9 });
    await savePfMeeting(s.admin, c.id, {
      kind: "REUNIAO_1",
      status: "REALIZADA",
      plannedOn: "2026-12-05",
      doneOn: "2026-12-05",
    });
    const a = await getPfJourney(s.admin, c.id);
    expect(a?.startDate).toBe("2026-12-05");
    expect(a?.endDate).toBe("2027-01-04");
    await savePfMeeting(s.admin, c.id, {
      kind: "REUNIAO_1",
      status: "REALIZADA",
      plannedOn: "2026-12-08",
      doneOn: "2026-12-08",
    });
    expect((await getPfJourney(s.admin, c.id))?.startDate).toBe("2026-12-05");
    expect(
      (await getPfJourney(s.admin, c.id))?.meetings.filter(
        (m) => m.kind === "REUNIAO_1",
      ),
    ).toHaveLength(1);
  });

  it("reuniões da jornada não são excluídas; extras sim", async () => {
    const s = await setupOrg();
    const c = await pfClient(s);
    await savePfMeeting(s.admin, c.id, {
      kind: "REUNIAO_1",
      status: "PREVISTA",
      plannedOn: "2026-12-05",
    });
    await savePfMeeting(s.admin, c.id, {
      kind: "EXTRAORDINARIA",
      status: "PREVISTA",
      plannedOn: "2026-12-12",
    });
    const j = await getPfJourney(s.admin, c.id);
    const core = j!.meetings.find((m) => m.kind === "REUNIAO_1")!;
    const extra = j!.meetings.find((m) => m.kind === "EXTRAORDINARIA")!;
    await expect(
      deletePfMeeting(s.admin, c.id, core.id),
    ).rejects.toBeInstanceOf(ValidationError);
    await deletePfMeeting(s.admin, c.id, extra.id);
    expect((await getPfJourney(s.admin, c.id))?.meetings).toHaveLength(1);
  });

  it("registro da etapa, perfil e plano de ação", async () => {
    const s = await setupOrg();
    const c = await pfClient(s);
    await savePfStage(s.admin, c.id, 2, {
      status: "PENDENTE",
      pending: "Falta o formulário",
      responsible: "Roberta",
    });
    await expect(
      savePfStage(s.admin, c.id, 99, { status: "PENDENTE" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await savePfProfile(s.admin, c.id, {
      profession: "Dentista",
      city: "Recife",
    });
    await savePfAction(s.admin, c.id, {
      description: "Renegociar cartão",
      status: "PENDENTE",
      dueOn: "2026-12-01",
    });
    await expect(
      savePfAction(s.admin, c.id, { description: "", status: "PENDENTE" }),
    ).rejects.toBeInstanceOf(ValidationError);
    const j = await getPfJourney(s.admin, c.id);
    expect(j?.stages.find((x) => x.stage === 2)?.status).toBe("PENDENTE");
    expect(j?.profile?.profession).toBe("Dentista");
    expect(j?.actions).toHaveLength(1);
    expect(j?.alerts.map((a) => a.kind)).toContain("etapa_pendente");
    await deletePfAction(s.admin, c.id, j!.actions[0].id);
    expect((await getPfJourney(s.admin, c.id))?.actions).toHaveLength(0);
  });

  it("concluir todos os itens de uma etapa avança o status e fica no histórico", async () => {
    const s = await setupOrg();
    const c = await pfClient(s);
    for (let i = 0; i < PF_STAGES[0].items.length; i++)
      await togglePfItem(s.admin, c.id, `1.${i}`);
    const j = await getPfJourney(s.admin, c.id);
    expect(j?.status).toBe("CONTRATACAO_CONFIRMADA");
    expect(j?.history.length).toBeGreaterThanOrEqual(PF_STAGES[0].items.length);
    await togglePfItem(s.admin, c.id, "1.0");
    expect((await getPfJourney(s.admin, c.id))?.doneItems).not.toContain("1.0");
    await expect(togglePfItem(s.admin, c.id, "99.9")).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("só fica ativo depois de definir a continuidade", async () => {
    const s = await setupOrg();
    const c = await pfClient(s);
    await expect(
      setPfStatus(s.admin, c.id, "ATIVO_APLICATIVO"),
    ).rejects.toBeInstanceOf(ValidationError);
    await setPfContinuity(s.admin, c.id, "ACOMPANHAMENTO_MENSAL");
    const j = await getPfJourney(s.admin, c.id);
    expect(j?.status).toBe("ATIVO_ACOMPANHAMENTO");
    await expect(setPfContinuity(s.admin, c.id, "XYZ")).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("a lista da página ROSAN LIFE traz só clientes PF", async () => {
    const s = await setupOrg();
    await pfClient(s);
    await createClient(s.admin, {
      legalName: "Empresa",
      tradeName: "Empresa",
      status: "ATIVO",
      services: [],
      memberIds: [],
    });
    const rows = await listPfClients(s.admin);
    expect(rows.map((r) => r.name)).toEqual(["Maria Souza"]);
    expect(await prisma.client.count()).toBe(2);
  });
});

describe("convite do ROSAN LIFE", () => {
  const OLD = { ...process.env };
  afterEach(() => {
    process.env = { ...OLD };
    vi.unstubAllGlobals();
  });

  async function ready() {
    const s = await setupOrg();
    const c = await createClient(s.admin, {
      legalName: "Maria",
      tradeName: "Maria",
      status: "ATIVO",
      services: [],
      serviceLines: ["CONSULTORIA_PF"],
      contactEmail: "maria@teste.com",
      memberIds: [],
    });
    return { s, c };
  }

  it("exige a configuração da ligação", async () => {
    const { s, c } = await ready();
    delete process.env.ROSAN_LIFE_URL;
    delete process.env.CENTRAL_API_SECRET;
    await expect(inviteToRosanLife(s.admin, c.id)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("pede o convite, devolve o link e registra no histórico", async () => {
    const { s, c } = await ready();
    process.env.ROSAN_LIFE_URL = "https://life.exemplo.com/";
    process.env.CENTRAL_API_SECRET = "s".repeat(40);
    delete process.env.RESEND_API_KEY;
    delete process.env.MAIL_FROM;
    const f = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ link: "https://life.exemplo.com/convite/abc" }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", f);
    const r = await inviteToRosanLife(s.admin, c.id);
    expect(r).toMatchObject({
      sent: false,
      link: "https://life.exemplo.com/convite/abc",
      email: "maria@teste.com",
    });
    const call = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[0]).toBe("https://life.exemplo.com/api/central/convite");
    expect((call[1].headers as Record<string, string>).authorization).toBe(
      `Bearer ${"s".repeat(40)}`,
    );
    const j = await getPfJourney(s.admin, c.id);
    expect(j?.appInvitedAt).not.toBeNull();
    expect(j?.history[0].summary).toContain("convite do ROSAN LIFE");
  });

  it("repassa o erro do app e não marca como enviado", async () => {
    const { s, c } = await ready();
    process.env.ROSAN_LIFE_URL = "https://life.exemplo.com";
    process.env.CENTRAL_API_SECRET = "s".repeat(40);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ erro: "Não autorizado" }), {
            status: 401,
          }),
      ),
    );
    await expect(inviteToRosanLife(s.admin, c.id)).rejects.toThrow(
      "Não autorizado",
    );
    expect((await getPfJourney(s.admin, c.id))?.appInvitedAt).toBeNull();
  });

  it("exige o e-mail do cliente", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, {
      legalName: "Sem",
      tradeName: "Sem",
      status: "ATIVO",
      services: [],
      serviceLines: ["CONSULTORIA_PF"],
      memberIds: [],
    });
    process.env.ROSAN_LIFE_URL = "https://x.com";
    process.env.CENTRAL_API_SECRET = "s".repeat(40);
    await expect(inviteToRosanLife(s.admin, c.id)).rejects.toThrow("e-mail");
  });
});
