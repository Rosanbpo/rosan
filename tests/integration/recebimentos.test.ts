import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, ValidationError } from "@/domain/permissions";
import { createClient } from "@/server/services/clients";
import { receiptsOverview, receivedBetween, registerReceipt, removeReceipt } from "@/server/services/receipts";
import { instantToLocalDate } from "@/domain/dates";
import { prisma } from "@/server/db";
import { resetDb, setupOrg } from "./helpers";

beforeEach(resetDb);

const base = (extra: Record<string, unknown> = {}) => ({ legalName: "Cliente Ltda", tradeName: "Cliente", status: "ATIVO", services: [], memberIds: [], monthlyFee: 1000, ...extra });
const today = () => instantToLocalDate(new Date());

describe("baixa de recebimento do cliente", () => {
  it("passa de a receber para parcial e recebido, e desfaz", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, base());
    const cur = today().slice(0, 7);
    let o = await receiptsOverview(s.admin, c.id);
    expect(o.months[0]).toMatchObject({ competence: cur, status: "ABERTO", received: 0, expected: 1000 });

    const r1 = await registerReceipt(s.admin, c.id, { competence: cur, amount: 400, receivedOn: today(), method: "Pix" });
    o = await receiptsOverview(s.admin, c.id);
    expect(o.months[0]).toMatchObject({ status: "PARCIAL", received: 400 });

    await registerReceipt(s.admin, c.id, { competence: cur, amount: 600, receivedOn: today() });
    o = await receiptsOverview(s.admin, c.id);
    expect(o.months[0]).toMatchObject({ status: "RECEBIDO", received: 1000 });
    expect(await receivedBetween(s.admin, `${cur}-01`, "2099-01-01")).toBe(1000);

    await removeReceipt(s.admin, r1.id);
    o = await receiptsOverview(s.admin, c.id);
    expect(o.months[0]).toMatchObject({ status: "PARCIAL", received: 600 });
    expect(await prisma.auditEvent.count({ where: { clientId: c.id, action: { startsWith: "receipt." } } })).toBe(3);
  });

  it("valida valor, data e competência", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, base());
    const cur = today().slice(0, 7);
    await expect(registerReceipt(s.admin, c.id, { competence: cur, amount: 0, receivedOn: today() })).rejects.toBeInstanceOf(ValidationError);
    await expect(registerReceipt(s.admin, c.id, { competence: cur, amount: 10, receivedOn: "2999-01-01" })).rejects.toBeInstanceOf(ValidationError);
    await expect(registerReceipt(s.admin, c.id, { competence: "2026-13", amount: 10, receivedOn: today() })).rejects.toBeInstanceOf(ValidationError);
  });

  it("operador não vê nem dá baixa", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, base({ responsibleOperatorId: s.op.userId, memberIds: [s.op.userId] }));
    await expect(registerReceipt(s.op, c.id, { competence: today().slice(0, 7), amount: 10, receivedOn: today() })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(receiptsOverview(s.op, c.id)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("recebimentos em atraso", () => {
  it("lista o cliente com meses vencidos sem baixa e some após dar baixa", async () => {
    const { overdueReceivables } = await import("@/server/services/receipts");
    const s = await setupOrg();
    const c = await createClient(s.admin, base({ serviceLines: ["BPO_FINANCEIRO"], startDate: "2026-01-01", billingDay: 1 }));
    const before = await overdueReceivables(s.admin);
    const row = before.rows.find((r) => r.clientId === c.id);
    expect(row).toBeTruthy();
    expect(row!.amount).toBeGreaterThanOrEqual(1000);
    for (const comp of row!.months) await registerReceipt(s.admin, c.id, { competence: comp, amount: 1000, receivedOn: today() });
    expect((await overdueReceivables(s.admin)).rows.find((r) => r.clientId === c.id)).toBeUndefined();
    await expect(overdueReceivables(s.op)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
