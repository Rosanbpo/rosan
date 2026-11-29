import { beforeEach, describe, expect, it, vi } from "vitest";
import { ValidationError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { createClient } from "@/server/services/clients";
import {
  completePublicIntake,
  generateIntakeLink,
  getIntake,
  getPublicIntake,
  markIntakeSent,
  revokeIntakeLink,
  saveIntakeEdit,
  savePublicAnswers,
} from "@/server/services/pf-intake";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
beforeEach(resetDb);

async function pf(
  s: Awaited<ReturnType<typeof setupOrg>>,
  name = "Maria Souza",
) {
  return createClient(s.admin, {
    legalName: name,
    tradeName: name,
    status: "ATIVO",
    services: [],
    serviceLines: ["CONSULTORIA_PF"],
    memberIds: [],
  });
}

describe("formulário de início", () => {
  it("fluxo completo: gerar, preencher aos poucos, retomar, concluir", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    expect((await getIntake(s.admin, c.id)).status).toBe("NAO_GERADO");
    const { token } = await generateIntakeLink(s.admin, c.id);
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect((await getIntake(s.admin, c.id)).status).toBe("LINK_GERADO");
    await markIntakeSent(s.admin, c.id);
    expect((await getIntake(s.admin, c.id)).status).toBe("ENVIADO");

    await savePublicAnswers(token, {
      q1: "Maria da Silva Souza",
      q6: "CLT",
      q21: ["Cartão de crédito", "Outras"],
    });
    expect((await getIntake(s.admin, c.id)).status).toBe("EM_PREENCHIMENTO");
    await savePublicAnswers(token, { q5: "Professora", q4: "81999990000" });
    const back = await getPublicIntake(token);
    expect(back.kind === "open" && back.answers).toMatchObject({
      q1: "Maria da Silva Souza",
      q5: "Professora",
      q6: "CLT",
    });
    // apagar uma resposta
    await savePublicAnswers(token, { q5: "" });
    const b2 = await getPublicIntake(token);
    expect(b2.kind === "open" && b2.answers.q5).toBeUndefined();
    // respostas inválidas são ignoradas
    await savePublicAnswers(token, { q6: "Inventada", zzz: "x" });
    const b3 = await getPublicIntake(token);
    expect(b3.kind === "open" && b3.answers.q6).toBeUndefined();

    await completePublicIntake(token);
    expect((await getIntake(s.admin, c.id)).status).toBe("RESPONDIDO");
    expect(
      (await prisma.client.findUniqueOrThrow({ where: { id: c.id } }))
        .contactPhone,
    ).toBe("81999990000");
    await expect(
      savePublicAnswers(token, { q1: "Outra" }),
    ).rejects.toBeInstanceOf(ValidationError);
    const done = await getPublicIntake(token);
    expect(done.kind).toBe("done");
    await expect(generateIntakeLink(s.admin, c.id)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("não envia sem nome e não sobrescreve telefone já cadastrado", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    await prisma.client.update({
      where: { id: c.id },
      data: { contactPhone: "111" },
    });
    const { token } = await generateIntakeLink(s.admin, c.id);
    await savePublicAnswers(token, { q4: "222" });
    await expect(completePublicIntake(token)).rejects.toBeInstanceOf(
      ValidationError,
    );
    await savePublicAnswers(token, { q1: "Maria" });
    await completePublicIntake(token);
    expect(
      (await prisma.client.findUniqueOrThrow({ where: { id: c.id } }))
        .contactPhone,
    ).toBe("111");
  });

  it("novo link mantém respostas e revoga o anterior; revogação e expiração bloqueiam", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    const a = await generateIntakeLink(s.admin, c.id);
    await savePublicAnswers(a.token, { q1: "Maria" });
    const b = await generateIntakeLink(s.admin, c.id);
    expect((await getPublicIntake(a.token)).kind).toBe("revoked");
    await expect(
      savePublicAnswers(a.token, { q2: "x" }),
    ).rejects.toBeInstanceOf(ValidationError);
    const nb = await getPublicIntake(b.token);
    expect(nb.kind === "open" && nb.answers.q1).toBe("Maria");

    await revokeIntakeLink(s.admin, c.id);
    expect((await getPublicIntake(b.token)).kind).toBe("revoked");

    const c2 = await generateIntakeLink(s.admin, c.id);
    await prisma.pfIntakeForm.updateMany({
      where: { token: c2.token },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await getPublicIntake(c2.token)).kind).toBe("expired");
    await expect(
      savePublicAnswers(c2.token, { q1: "x" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect((await getPublicIntake("curto")).kind).toBe("invalid");
    expect((await getPublicIntake("x".repeat(43))).kind).toBe("invalid");
  });

  it("isola as respostas entre clientes", async () => {
    const s = await setupOrg();
    const c1 = await pf(s, "Cliente Um");
    const c2 = await pf(s, "Cliente Dois");
    const t1 = (await generateIntakeLink(s.admin, c1.id)).token;
    const t2 = (await generateIntakeLink(s.admin, c2.id)).token;
    await savePublicAnswers(t1, { q1: "Um", q15: "aluguel" });
    await savePublicAnswers(t2, { q1: "Dois" });
    const g1 = await getIntake(s.admin, c1.id);
    const g2 = await getIntake(s.admin, c2.id);
    const val = (g: typeof g1, id: string) =>
      g.sections.flatMap((x) => x.rows).find((r) => r.id === id)?.current;
    expect(val(g1, "q1")).toBe("Um");
    expect(val(g2, "q1")).toBe("Dois");
    expect(val(g2, "q15")).toBe("");
  });

  it("correções da gestora preservam a resposta original e geram histórico", async () => {
    const s = await setupOrg();
    const c = await pf(s);
    const { token } = await generateIntakeLink(s.admin, c.id);
    await savePublicAnswers(token, { q11: "3000" });
    await saveIntakeEdit(
      s.admin,
      c.id,
      "q11",
      "3200",
      "Confirmado no holerite",
    );
    await saveIntakeEdit(s.admin, c.id, "q11", "3200"); // sem mudança, não duplica
    const v = await getIntake(s.admin, c.id);
    const row = v.sections.flatMap((x) => x.rows).find((r) => r.id === "q11")!;
    expect(row).toMatchObject({
      answer: "3000",
      current: "3200",
      edited: true,
    });
    expect(v.edits).toHaveLength(1);
    expect(v.edits[0]).toMatchObject({ oldValue: "3000", newValue: "3200" });
    await expect(
      saveIntakeEdit(s.admin, c.id, "q999", "x"),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("cliente só BPO não tem formulário", async () => {
    const s = await setupOrg();
    const c = await createClient(s.admin, {
      legalName: "Emp",
      tradeName: "Emp",
      status: "ATIVO",
      services: [],
      serviceLines: ["BPO_FINANCEIRO"],
      memberIds: [],
    });
    await expect(generateIntakeLink(s.admin, c.id)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});
