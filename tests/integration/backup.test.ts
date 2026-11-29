import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/domain/permissions";
import { exportOrganizationData } from "@/server/services/backup";
import { createClient } from "@/server/services/clients";
import { registerReceipt } from "@/server/services/receipts";
import { instantToLocalDate } from "@/domain/dates";
import { resetDb, setupOrg } from "./helpers";

beforeEach(resetDb);

describe("backup", () => {
  it("exporta dados sem senhas e só para administrador", async () => {
    const s = await setupOrg();
    await createClient(s.admin, { legalName: "Cliente Ltda", tradeName: "Cliente", status: "ATIVO", services: [], memberIds: [] });
    const c = (await exportOrganizationData(s.admin)).clientes[0]!;
    const today = instantToLocalDate(new Date());
    await registerReceipt(s.admin, c.id, { competence: today.slice(0, 7), amount: 250, receivedOn: today });
    const data = await exportOrganizationData(s.admin);
    expect(data.clientes).toHaveLength(1);
    expect(data.recebimentosDosClientes).toHaveLength(1);
    const json = JSON.stringify(data);
    expect(json).not.toContain("passwordHash");
    expect(json).not.toContain("secretEnc");
    expect(json).not.toContain("totpSecretEnc");
    await expect(exportOrganizationData(s.op)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
