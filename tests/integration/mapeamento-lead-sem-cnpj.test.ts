import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { ALL_QUESTIONS } from "@/domain/diagnosis-form";
import { createLeadDiagnosisLink, submitLeadDiagnosisByToken } from "@/server/services/lead-diagnosis";
import { convertLeadToClient } from "@/server/services/leads";

import { resetDb, setupOrg } from "./helpers";

beforeEach(resetDb);
describe("mapeamento do lead sem CNPJ", () => {
  it("aceita, salva no lead e leva as respostas para o cliente", async () => {
    const { admin: actor, org } = await setupOrg();
    const lead = await prisma.lead.create({ data: { organizationId: org.id, companyName: "Startup"} as never });
    const token = await createLeadDiagnosisLink(actor, lead.id);
    const raw: Record<string, unknown> = {};
    for (const q of ALL_QUESTIONS) raw[q.key] = q.type === "checks" ? [q.options![0]] : q.type === "radio" ? q.options![0] : q.type === "yesno" ? "Não" : q.type === "email" ? "a@b.com" : q.type === "tel" ? "11999998888" : q.type === "number" ? "1" : q.type === "money" ? "1000,00" : "xx";
    raw.hasCnpj = "Ainda não tenho CNPJ";
    raw.cnpj = "";
    await submitLeadDiagnosisByToken(token, raw);
    const saved = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(saved.mappingSubmittedAt).not.toBeNull();
    expect((saved.mappingAnswers as Record<string, string>).hasCnpj).toBe("Ainda não tenho CNPJ");
    expect(saved.cnpj).toBeNull();
    const client = await convertLeadToClient(actor, lead.id);
    const clientId = client.id;
    const diag = await prisma.clientDiagnosis.findUnique({ where: { clientId } });
    expect(diag?.answers).toMatchObject({ hasCnpj: "Ainda não tenho CNPJ" });
  });
});
