import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildDocsMail } from "@/domain/client-requests";
import { ForbiddenError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { createRequest, listClientRequests, portalRequests, publishRequests, setRequestStatus } from "@/server/services/client-requests";
import { informDocuments, pendingReturns, saveAnswerDraft, submitAnswers } from "@/server/services/portal-answers";
import { acceptInvite, inviteToPortal, readSession } from "@/server/services/portal-auth";
import { createStandardQuestion, deleteStandardQuestion, listLibrary, updateStandardQuestion } from "@/server/services/question-library";
import { addQuickNote, listQuickNotes } from "@/server/services/quick-notes";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
const BASE = "https://portal.test";
let sent: Array<{ to: string[]; subject: string }>;

beforeEach(async () => {
  await resetDb();
  sent = [];
  process.env.RESEND_API_KEY = "k";
  process.env.MAIL_FROM = "Rosan Finanças <contato@rosanfinancas.com.br>";
  vi.stubGlobal("fetch", vi.fn(async (_u: string, init: { body: string }) => {
    const b = JSON.parse(init.body) as { to: string[]; subject: string };
    sent.push({ to: b.to, subject: b.subject });
    return new Response("{}", { status: 200 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

async function world() {
  const s = await setupOrg();
  const a = await prisma.client.create({ data: { organizationId: s.org.id, legalName: "Empresa A", tradeName: "Empresa A", status: "ATIVO" } as never });
  const inv = await inviteToPortal(s.admin, a.id, { name: "Maria Silva", email: "maria@a.com" });
  const pa = (await readSession((await acceptInvite(inv.token!, "senhaforte123")).token))!;
  const lib = await listLibrary(s.admin);
  const q = (label: string) => lib.find((l) => l.label === label)!.id;
  return { ...s, a, pa, lib, q };
}

const valor = (n: number) => ({ kind: "VALOR", amount: String(n), occurredOn: "2026-10-12", bank: "Itaú" });

async function mkValor(w: Awaited<ReturnType<typeof world>>, n: number) {
  return createRequest(w.admin, w.a.id, valor(n), [
    { standardId: w.q("A que se refere esse pagamento?") },
    { standardId: w.q("Existe nota fiscal?") },
    { standardId: w.q("Qual o número da nota fiscal?"), parentIndex: 1 },
  ]);
}

describe("Biblioteca de perguntas", () => {
  it("nasce com as perguntas padrão, permite criar, editar e excluir sem afetar solicitações já feitas", async () => {
    const w = await world();
    expect(w.lib.map((l) => l.label)).toEqual(expect.arrayContaining(["A que se refere esse pagamento?", "Quem recebeu esse pagamento?", "Existe nota fiscal?", "Qual o número da nota fiscal?", "Qual a finalidade desse pagamento?", "A qual fornecedor ou prestador esse pagamento se refere?"]));
    const r = await mkValor(w, 100);
    const nova = await createStandardQuestion(w.admin, { label: "Qual o centro de custo?", category: "Despesas", type: "TEXT", kinds: ["VALOR"] });
    await expect(createStandardQuestion(w.admin, { label: "qual o centro de custo?", category: "Despesas" })).rejects.toThrow("já está");
    await updateStandardQuestion(w.admin, nova.id, { label: "Qual o centro de custo do pagamento?", category: "Despesas", type: "TEXT" });
    await deleteStandardQuestion(w.admin, w.q("A que se refere esse pagamento?"));
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    const [p] = await portalRequests(w.pa, w.a.id);
    expect(p!.questions.map((x) => x.label)).toContain("A que se refere esse pagamento?");
    expect(r.id).toBe(p!.id);
    await expect(createStandardQuestion(w.op, { label: "Pergunta do operador" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("Valores a identificar: respostas em lote", () => {
  it("rascunho persiste, envio incompleto é recusado, condicional só vale com Sim e o envio vai para análise", async () => {
    const w = await world();
    const r1 = await mkValor(w, 100);
    const r2 = await mkValor(w, 250);
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    const list = await portalRequests(w.pa, w.a.id);
    const p1 = list.find((x) => x.id === r1.id)!;
    const [qRef, qNf, qNum] = p1.questions;
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r1.id, questionId: qRef!.id, body: "Aluguel de outubro" });
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r1.id, questionId: qNf!.id, body: "SIM" });
    // rascunho preservado ao recarregar
    expect((await portalRequests(w.pa, w.a.id)).find((x) => x.id === r1.id)!.questions[0]!.answers[0]!.body).toBe("Aluguel de outubro");
    // faltou o número da NF (obrigatório porque NF = Sim)
    await expect(submitAnswers(w.pa, w.a.id, [r1.id])).rejects.toThrow("Qual o número da nota fiscal?");
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r1.id, questionId: qNum!.id, body: "1234" });
    // r2 ainda sem respostas: envio só da r1
    const res = await submitAnswers(w.pa, w.a.id, [r1.id]);
    expect(res.sent).toBe(1);
    const after = await portalRequests(w.pa, w.a.id);
    expect(after.find((x) => x.id === r1.id)!.status).toBe("EM_ANALISE");
    expect(after.find((x) => x.id === r2.id)!.status).toBe("PUBLICADA");
    // respondida não aceita mais edição do cliente
    await expect(saveAnswerDraft(w.pa, w.a.id, { requestId: r1.id, questionId: qRef!.id, body: "outra" })).rejects.toThrow("não aceita respostas");
    // NF = Não: pergunta condicionada não é exigida
    const q2 = after.find((x) => x.id === r2.id)!.questions;
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r2.id, questionId: q2[0]!.id, body: "Taxa bancária" });
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r2.id, questionId: q2[1]!.id, body: "NAO" });
    await submitAnswers(w.pa, w.a.id, [r2.id]);
    expect((await portalRequests(w.pa, w.a.id)).every((x) => x.status === "EM_ANALISE")).toBe(true);
    const ret = await pendingReturns(w.admin);
    expect(ret).toHaveLength(2);
    expect(ret[0]!.client.tradeName).toBe("Empresa A");
    expect(ret.flatMap((r) => r.items.map((i) => i.code)).sort()).toEqual(["PEN-0001", "PEN-0002"]);
  });

  it("vários valores em um único envio geram um único retorno", async () => {
    const w = await world();
    const ids: string[] = [];
    for (const n of [10, 20, 30]) {
      const r = await mkValor(w, n);
      ids.push(r.id);
    }
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    for (const x of await portalRequests(w.pa, w.a.id)) {
      await saveAnswerDraft(w.pa, w.a.id, { requestId: x.id, questionId: x.questions[0]!.id, body: "Compra" });
      await saveAnswerDraft(w.pa, w.a.id, { requestId: x.id, questionId: x.questions[1]!.id, body: "NAO" });
    }
    await submitAnswers(w.pa, w.a.id, ids);
    const ret = await pendingReturns(w.admin);
    expect(ret).toHaveLength(1);
    expect(ret[0]!.items).toHaveLength(3);
    expect(ret[0]!.userName).toBe("Maria Silva");
  });

  it("outro cliente não responde nem lê pendência alheia", async () => {
    const w = await world();
    const r = await mkValor(w, 10);
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    const b = await prisma.client.create({ data: { organizationId: w.org.id, legalName: "B", tradeName: "B", status: "ATIVO" } as never });
    const inv = await inviteToPortal(w.admin, b.id, { name: "João", email: "joao@b.com" });
    const pb = (await readSession((await acceptInvite(inv.token!, "senhaforte123")).token))!;
    await expect(submitAnswers(pb, b.id, [r.id])).rejects.toBeInstanceOf(ForbiddenError);
    await expect(submitAnswers(pb, w.a.id, [r.id])).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("Documentos e declaração de envio por e-mail", () => {
  it("um único e-mail para vários documentos, com assunto padrão e referência de cada pendência", () => {
    const m = buildDocsMail("Padaria Bela", [{ label: "Extrato de outubro", code: "PEN-0003" }, { label: "Nota fiscal", code: "PEN-0004" }]);
    expect(m.to).toBe("contato@rosanfinancas.com.br");
    expect(m.subject).toBe("Padaria Bela - Envio de documentação solicitado pela Rosan - Portal do Cliente");
    expect(m.body).toContain("PEN-0003");
    expect(m.body).toContain("PEN-0004");
    expect(m.body).toContain("Anexe os arquivos");
    expect(m.href.startsWith("mailto:contato@rosanfinancas.com.br?subject=")).toBe(true);
  });

  it("cliente declara envio; Rosan confere, conclui só algumas e devolve outra; histórico preservado", async () => {
    const w = await world();
    const d = [] as string[];
    for (const t of ["Extrato", "Fatura do cartão", "Contrato"]) {
      const r = await createRequest(w.admin, w.a.id, { kind: "DOCUMENTO", title: t, description: `Enviar ${t}.` });
      d.push(r.id);
    }
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    sent.length = 0;
    await informDocuments(w.pa, w.a.id, d);
    const list = await portalRequests(w.pa, w.a.id);
    expect(list.every((x) => x.status === "CLIENTE_INFORMOU_ENVIO")).toBe(true); // visível ao cliente, não concluída
    const ret = await pendingReturns(w.admin, w.a.id);
    expect(ret).toHaveLength(1);
    expect(ret[0]!.kind).toBe("DOCUMENTOS");
    expect(ret[0]!.items.map((i) => i.code).sort()).toEqual(["PEN-0001", "PEN-0002", "PEN-0003"]);
    // conferência individual
    await setRequestStatus(w.admin, d[0]!, { status: "CONCLUIDA", baseUrl: BASE });
    await setRequestStatus(w.admin, d[1]!, { status: "EM_ANALISE", note: "Recebido, conferindo.", baseUrl: BASE });
    await setRequestStatus(w.admin, d[2]!, { status: "AGUARDANDO_CLIENTE", note: "O arquivo veio ilegível. Reenvie, por favor.", baseUrl: BASE });
    const p = await portalRequests(w.pa, w.a.id);
    const by = (id: string) => p.find((x) => x.id === id)!;
    expect(by(d[0]!).status).toBe("CONCLUIDA");
    expect(by(d[2]!).status).toBe("AGUARDANDO_CLIENTE");
    expect(by(d[2]!).orientation).toBe("O arquivo veio ilegível. Reenvie, por favor.");
    expect(by(d[2]!).events.map((e) => e.kind)).toEqual(expect.arrayContaining(["PUBLICADA", "DOCUMENTO_INFORMADO", "STATUS"]));
    // painel: só o que ainda precisa de conferência (a devolvida ao cliente sai)
    const left = await pendingReturns(w.admin, w.a.id);
    expect(left[0]!.items.filter((i) => i.open).map((i) => i.code)).toEqual(["PEN-0002"]);
    // devolvida ao cliente pode declarar de novo
    await informDocuments(w.pa, w.a.id, [d[2]!]);
    expect((await portalRequests(w.pa, w.a.id)).find((x) => x.id === d[2])!.status).toBe("CLIENTE_INFORMOU_ENVIO");
    expect((await listClientRequests(w.admin, w.a.id)).length).toBe(3);
    // devolver sem orientação é recusado
    await expect(setRequestStatus(w.admin, d[1]!, { status: "PUBLICADA", baseUrl: BASE })).rejects.toThrow("orientação");
  });

  it("NF = Sim em um valor gera item de documento e permite declarar envio", async () => {
    const w = await world();
    const r = await mkValor(w, 99);
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    const q = (await portalRequests(w.pa, w.a.id))[0]!.questions;
    await expect(informDocuments(w.pa, w.a.id, [r.id])).rejects.toThrow("não pede documento");
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r.id, questionId: q[0]!.id, body: "Material" });
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r.id, questionId: q[1]!.id, body: "SIM" });
    await saveAnswerDraft(w.pa, w.a.id, { requestId: r.id, questionId: q[2]!.id, body: "55" });
    await submitAnswers(w.pa, w.a.id, [r.id]);
    await setRequestStatus(w.admin, r.id, { status: "AGUARDANDO_CLIENTE", note: "Envie a nota fiscal.", baseUrl: BASE });
    await informDocuments(w.pa, w.a.id, [r.id]);
    expect((await portalRequests(w.pa, w.a.id))[0]!.status).toBe("CLIENTE_INFORMOU_ENVIO");
  });
});

describe("Observações rápidas e escopo do e-mail", () => {
  it("observação rápida é interna, com data e autoria, e não aparece no portal", async () => {
    const w = await world();
    await addQuickNote(w.admin, w.a.id, "Cliente pediu para ligar na sexta.");
    const n = await listQuickNotes(w.admin, w.a.id);
    expect(n).toHaveLength(1);
    expect(n[0]!.author).toBeTruthy();
    expect(JSON.stringify(await portalRequests(w.pa, w.a.id))).not.toContain("ligar na sexta");
  });

  it("o código do portal não lê caixa de e-mail nem importa anexos", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const files = ["src/server/services/portal-answers.ts", "src/server/services/client-requests.ts", "src/components/portal-views.tsx", ...readdirSync("src/app/portal").filter((f) => f.endsWith(".ts")).map((f) => `src/app/portal/${f}`)];
    for (const f of files) {
      const txt = readFileSync(f, "utf8");
      expect(txt, f).not.toMatch(/gmail|imap|inbound|email\.received|googleapis/i);
      expect(txt, f).not.toMatch(/type="file"/);
    }
  });
});
