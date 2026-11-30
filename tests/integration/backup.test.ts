import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/domain/permissions";
import { exportOrganizationData } from "@/server/services/backup";
import { createClient } from "@/server/services/clients";
import { ensurePfJourney } from "@/server/services/pf-journey";
import { generateIntakeLink } from "@/server/services/pf-intake";
import { registerReceipt } from "@/server/services/receipts";
import { instantToLocalDate } from "@/domain/dates";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));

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

  it("inclui a Consultoria Pessoal, sem os links do formulário", async () => {
    const s = await setupOrg();
    await createClient(s.admin, { legalName: "Maria", tradeName: "Maria", status: "ATIVO", services: [], serviceLines: ["CONSULTORIA_PF"], memberIds: [] });
    const c = (await exportOrganizationData(s.admin)).clientes[0]!;
    await ensurePfJourney(s.admin, c.id);
    const link = await generateIntakeLink(s.admin, c.id);
    const data = await exportOrganizationData(s.admin);
    expect(data.consultoriaPessoal).toHaveLength(1);
    expect(data.consultoriaPessoal[0]!.clientId).toBe(c.id);
    expect(data.consultoriaPessoal[0]!.intakeForms).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain(link.token);
  });
});
