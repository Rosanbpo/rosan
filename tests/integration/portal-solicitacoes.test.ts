import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { addInternalNote, createRequest, deleteDraft, listClientRequests, portalRequests, publishRequests, setRequestStatus, updateRequest } from "@/server/services/client-requests";
import { addReport, portalReportFile, portalReports, publishClosing, publishReports } from "@/server/services/client-reports";
import { enqueueMail, listOutbox, retryFailedMails } from "@/server/services/notify";
import { acceptInvite, inviteToPortal, readSession } from "@/server/services/portal-auth";
import { resetDb, setupOrg } from "./helpers";

vi.mock("server-only", () => ({}));
const BASE = "https://portal.test";

let sent: Array<{ to: string[]; subject: string }>;
let failNext = false;

beforeEach(async () => {
  await resetDb();
  sent = [];
  failNext = false;
  process.env.RESEND_API_KEY = "k";
  process.env.MAIL_FROM = "Rosan <x@rosan.test>";
  vi.stubGlobal("fetch", vi.fn(async (_u: string, init: { body: string }) => {
    if (failNext) return new Response("erro", { status: 500 });
    const b = JSON.parse(init.body) as { to: string[]; subject: string };
    sent.push({ to: b.to, subject: b.subject });
    return new Response("{}", { status: 200 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

async function world() {
  const s = await setupOrg();
  await prisma.organization.update({ where: { id: s.org.id }, data: { email: "gestora@rosan.test" } });
  const mk = (n: string) => prisma.client.create({ data: { organizationId: s.org.id, legalName: n, tradeName: n, status: "ATIVO" } as never });
  const a = await mk("Empresa A");
  const b = await mk("Empresa B");
  const portal = async (clientId: string, email: string) => {
    const inv = await inviteToPortal(s.admin, clientId, { name: "Maria Silva", email });
    const ses = await acceptInvite(inv.token!, "senhaforte123");
    return (await readSession(ses.token))!;
  };
  return { ...s, a, b, pa: await portal(a.id, "maria@a.com"), pb: await portal(b.id, "joao@b.com") };
}

const req = (title = "Enviar extrato") => ({ title, description: "Precisamos do extrato de outubro." });

describe("Portal: pendências, relatórios e notificações", () => {
  it("rascunho não notifica nem aparece; a publicação em lote gera um único e-mail", async () => {
    const w = await world();
    const r1 = await createRequest(w.admin, w.a.id, req("Extrato"));
    await createRequest(w.admin, w.a.id, req("Comprovante"));
    await updateRequest(w.admin, r1.id, { description: "Extrato de outubro, em PDF." }, { baseUrl: BASE });
    expect(sent).toHaveLength(0);
    expect(await portalRequests(w.pa, w.a.id)).toHaveLength(0);
    const res = await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    expect(res.published).toBe(2);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toEqual(["maria@a.com"]);
    expect(sent[0]!.subject).toContain("2 novas pendências");
    expect((await portalRequests(w.pa, w.a.id)).map((r) => r.code).sort()).toEqual(["PEN-0001", "PEN-0002"]);
    await expect(publishRequests(w.admin, w.a.id, { baseUrl: BASE })).rejects.toThrow("Não há rascunhos");
    expect(sent).toHaveLength(1);
    // rascunho pode ser excluído; publicada não
    const d = await createRequest(w.admin, w.a.id, req("Outro"));
    await deleteDraft(w.admin, d.id);
    await expect(deleteDraft(w.admin, r1.id)).rejects.toThrow("rascunhos");
  });

  it("fluxo de status: só a equipe muda; o cliente vê o reflexo, o histórico e nunca a nota interna", async () => {
    const w = await world();
    const r = await createRequest(w.admin, w.a.id, { ...req(), orientation: "Envie o PDF do extrato.", channel: "WHATSAPP" });
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    sent.length = 0;
    let p = (await portalRequests(w.pa, w.a.id))[0]!;
    expect(p.status).toBe("PUBLICADA");
    expect(p.orientation).toBe("Envie o PDF do extrato.");
    expect(p.channel).toBe("WHATSAPP");
    expect(p.publishedAt).toBeTruthy();
    await setRequestStatus(w.admin, r.id, { status: "EM_ANALISE", note: "Recebido por WhatsApp.", baseUrl: BASE });
    expect(sent).toHaveLength(0); // sem "avisar", nenhum e-mail
    await addInternalNote(w.admin, r.id, "Cliente costuma atrasar.");
    p = (await portalRequests(w.pa, w.a.id))[0]!;
    expect(p.status).toBe("EM_ANALISE");
    expect(p.events.map((e) => e.kind)).toEqual(["PUBLICADA", "STATUS"]);
    expect(JSON.stringify(p)).not.toContain("atrasar");
    await setRequestStatus(w.admin, r.id, { status: "CONCLUIDA", notifyClient: true, baseUrl: BASE });
    expect(sent).toHaveLength(1);
    p = (await portalRequests(w.pa, w.a.id))[0]!;
    expect(p.status).toBe("CONCLUIDA");
    expect(p.concludedAt).toBeTruthy();
    const ev = (await listClientRequests(w.admin, w.a.id))[0]!.events;
    expect(ev.filter((e) => e.kind === "STATUS").every((e) => e.authorName === "Admin" || e.authorName)).toBe(true);
    await expect(setRequestStatus(w.admin, r.id, { status: "CONCLUIDA", baseUrl: BASE })).rejects.toThrow("já está");
    // operador sem permissão de gestão não muda status
    await expect(setRequestStatus(w.op, r.id, { status: "PUBLICADA", baseUrl: BASE })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("não há caminho de resposta, upload ou edição do cliente no portal", async () => {
    const services = await import("@/server/services/client-requests");
    const actions = await import("@/app/portal/actions");
    expect(Object.keys(services).filter((k) => /respond|received|reply/i.test(k))).toEqual([]);
    expect(Object.keys(actions).filter((k) => /respond|reply|upload|message|enviar/i.test(k))).toEqual([]);
    const { readFileSync } = await import("node:fs");
    const views = readFileSync("src/components/portal-views.tsx", "utf8");
    expect(views).not.toMatch(/<form|<textarea|type="file"/);
  });

  it("rascunho não aparece no portal; pendência de despesa a identificar mantém a categoria", async () => {
    const w = await world();
    const r = await createRequest(w.admin, w.a.id, { ...req("Débito 12/10"), kind: "DESPESA_A_IDENTIFICAR" });
    expect((await listClientRequests(w.admin, w.a.id))[0]!.category).toBe("Despesa a Identificar");
    await expect(setRequestStatus(w.admin, r.id, { status: "EM_ANALISE", baseUrl: BASE })).rejects.toThrow("Publique");
    expect(await portalRequests(w.pa, w.a.id)).toHaveLength(0);
  });

  it("um cliente não vê pendências de outra empresa", async () => {
    const w = await world();
    await createRequest(w.admin, w.a.id, req());
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    await expect(portalRequests(w.pb, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect(await portalRequests(w.pb, w.b.id)).toHaveLength(0);
  });

  it("registra falhas, reprocessa e não duplica e-mails", async () => {
    const w = await world();
    failNext = true;
    const r = await createRequest(w.admin, w.a.id, req());
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    expect(r.id).toBeTruthy();
    let box = await listOutbox(w.admin);
    expect(box).toHaveLength(1);
    expect(box[0]!.status).toBe("FALHOU");
    expect(box[0]!.lastError).toContain("500");
    failNext = false;
    expect(await retryFailedMails(w.admin)).toEqual({ sent: 1, failed: 0 });
    box = await listOutbox(w.admin);
    expect(box[0]!.status).toBe("ENVIADO");
    expect(box[0]!.attempts).toBe(2);
    expect(await retryFailedMails(w.admin)).toEqual({ sent: 0, failed: 0 });
    expect(sent).toHaveLength(1);
    const again = await enqueueMail({ organizationId: w.org.id, kind: "X", dedupeKey: box[0]! && (await prisma.mailOutbox.findFirstOrThrow()).dedupeKey, audience: "CLIENTE", toEmail: "maria@a.com", rendered: { subject: "s", html: "h", text: "t" } });
    expect(again.created).toBe(false);
    expect(sent).toHaveLength(1);
  });

  it("sem configuração de e-mail, o envio fica registrado como falha (não finge que enviou)", async () => {
    const w = await world();
    delete process.env.RESEND_API_KEY;
    await createRequest(w.admin, w.a.id, req());
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    const box = await listOutbox(w.admin);
    expect(box[0]!.status).toBe("FALHOU");
    expect(box[0]!.lastError).toContain("não foi configurado");
  });

  it("relatórios: rascunho fica oculto, publicação avisa uma vez, histórico permanece e outro cliente não baixa", async () => {
    const w = await world();
    const file = { contentType: "application/pdf", data: Buffer.from("%PDF-1.4 teste") };
    const f1 = await addReport(w.admin, w.a.id, { competence: "2026-10", type: "FLUXO_CAIXA", fileName: "fluxo.pdf", ...file });
    await addReport(w.admin, w.a.id, { competence: "2026-10", type: "CONTAS_PAGAR", fileName: "cp.pdf", ...file });
    expect(await portalReports(w.pa, w.a.id)).toHaveLength(0);
    expect(sent).toHaveLength(0);
    expect((await publishReports(w.admin, w.a.id, { baseUrl: BASE })).published).toBe(2);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).toContain("2 novos relatórios");
    await addReport(w.admin, w.a.id, { competence: "2026-11", type: "FLUXO_CAIXA", fileName: "fluxo-nov.pdf", ...file });
    await publishReports(w.admin, w.a.id, { baseUrl: BASE });
    const list = await portalReports(w.pa, w.a.id);
    expect(list).toHaveLength(3);
    expect(list[0]!.competence).toBe("2026-11");
    expect((await portalReportFile(w.pa, f1.id)).data.length).toBeGreaterThan(5);
    await expect(portalReportFile(w.pb, f1.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addReport(w.admin, w.a.id, { competence: "2026-10", type: "OUTRO", fileName: "x.exe", contentType: "application/x-msdownload", data: Buffer.from("x") })).rejects.toThrow("Formato");
  });

  it("fechamento: cada competência é um registro, não repete e avisa o cliente", async () => {
    const w = await world();
    await publishClosing(w.admin, w.a.id, "2026-10", { baseUrl: BASE });
    await publishClosing(w.admin, w.a.id, "2026-11", { baseUrl: BASE });
    await expect(publishClosing(w.admin, w.a.id, "2026-11", { baseUrl: BASE })).rejects.toThrow("já foi disponibilizado");
    expect(await prisma.clientPublishedClosing.count({ where: { clientId: w.a.id } })).toBe(2);
    expect(sent.map((s) => s.subject)).toEqual(["Fechamento de outubro de 2026 disponível — Rosan Finanças", "Fechamento de novembro de 2026 disponível — Rosan Finanças"]);
  });
});

describe("Portal: prévia, mensalidade e lembretes", () => {
  it("a prévia mostra exatamente o que o cliente vê, com os mesmos dados e permissões", async () => {
    const { previewSession } = await import("@/server/services/portal-data");
    const { portalHome, portalFeed } = await import("@/server/services/portal-data");
    const w = await world();
    const r = await createRequest(w.admin, w.a.id, req("Extrato"));
    await createRequest(w.admin, w.a.id, req("Ainda rascunho"));
    await publishRequests(w.admin, w.a.id, { ids: [r.id], baseUrl: BASE });
    await publishClosing(w.admin, w.a.id, "2026-10", { baseUrl: BASE });
    const prev = await previewSession(w.admin, w.a.id);
    const real = await portalRequests(w.pa, w.a.id);
    expect((await portalRequests(prev, w.a.id)).map((x) => x.id)).toEqual(real.map((x) => x.id));
    expect(real).toHaveLength(1);
    const homePrev = await portalHome(prev, w.a.id);
    const homeReal = await portalHome(w.pa, w.a.id);
    expect(homePrev.openCount).toBe(homeReal.openCount);
    expect(homePrev.lastClosing?.competence).toBe("2026-10");
    expect((await portalFeed(prev, w.a.id)).length).toBe((await portalFeed(w.pa, w.a.id)).length);
    // outro cliente não aparece na prévia
    await expect(portalRequests(prev, w.b.id)).rejects.toBeInstanceOf(ForbiddenError);
    // operador sem acesso ao cliente não consegue abrir a prévia
    await expect(previewSession(w.op, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("mensalidade: situação do portal acompanha os recebimentos registrados", async () => {
    const { portalFinance } = await import("@/server/services/portal-data");
    const { registerReceipt } = await import("@/server/services/receipts");
    const w = await world();
    await prisma.client.update({ where: { id: w.a.id }, data: { monthlyFee: 500, billingDay: 10 } });
    const cur = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
    let f = await portalFinance(w.pa, w.a.id);
    expect(["AGUARDANDO_PAGAMENTO", "EM_ATRASO"]).toContain(f.situation);
    await registerReceipt(w.admin, w.a.id, { competence: cur, amount: 500, receivedOn: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) });
    f = await portalFinance(w.pa, w.a.id);
    expect(f.history[0]!.status).toBe("RECEBIDO");
    expect(f.monthlyFee).toBe(500);
    await expect(portalFinance(w.pb, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
    await prisma.client.update({ where: { id: w.b.id }, data: { monthlyFee: null } });
    expect((await portalFinance(w.pb, w.b.id)).situation).toBe("SEM_MENSALIDADE");
  });

  it("lembretes ficam até serem resolvidos e podem virar rascunho de pendência sem enviar nada", async () => {
    const { addReminder, listReminders, reminderToRequest } = await import("@/server/services/client-reminders");
    const w = await world();
    const old = await addReminder(w.admin, w.a.id, "Cobrar extrato", "2020-01-01");
    await addReminder(w.admin, w.a.id, "Sem data");
    const list = await listReminders(w.admin, w.a.id);
    expect(list.map((r) => r.text)).toEqual(["Cobrar extrato", "Sem data"]);
    expect(list[0]!.dueOn?.toISOString().slice(0, 10)).toBe("2020-01-01");
    const draft = await reminderToRequest(w.admin, old.id);
    expect(draft.status).toBe("RASCUNHO");
    expect(sent).toHaveLength(0);
    expect(await portalRequests(w.pa, w.a.id)).toHaveLength(0);
    await expect(reminderToRequest(w.admin, old.id)).rejects.toThrow("já foi resolvido");
  });
});

describe("Portal: link da fatura (Conta Azul)", () => {
  it("só aceita https, aparece no portal do cliente certo e pode ser removido", async () => {
    const { portalFinance } = await import("@/server/services/portal-data");
    const { setInvoiceLink } = await import("@/server/services/receipts");
    const w = await world();
    await prisma.client.update({ where: { id: w.a.id }, data: { monthlyFee: 500, billingDay: 10 } });
    const cur = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
    await expect(setInvoiceLink(w.admin, w.a.id, cur, "javascript:alert(1)")).rejects.toThrow("https");
    await expect(setInvoiceLink(w.admin, w.a.id, cur, "http://x.com/f")).rejects.toThrow("https");
    await setInvoiceLink(w.admin, w.a.id, cur, "https://app.contaazul.com/fatura/abc");
    await setInvoiceLink(w.admin, w.a.id, cur, "https://app.contaazul.com/fatura/def"); // atualiza, não duplica
    expect(await prisma.clientInvoiceLink.count({ where: { clientId: w.a.id } })).toBe(1);
    expect((await portalFinance(w.pa, w.a.id)).currentInvoiceUrl).toBe("https://app.contaazul.com/fatura/def");
    await expect(portalFinance(w.pb, w.a.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await portalFinance(w.pb, w.b.id)).currentInvoiceUrl).toBeNull();
    await expect(setInvoiceLink(w.op2, w.a.id, cur, "https://x.com/y")).rejects.toThrow();
    await setInvoiceLink(w.admin, w.a.id, cur, "");
    expect((await portalFinance(w.pa, w.a.id)).currentInvoiceUrl).toBeNull();
  });
});

describe("Central: resumo do portal e lista de clientes", () => {
  it("resumo conta só a carteira permitida e a lista traz pendências do portal e última atividade", async () => {
    const { portalOverview } = await import("@/server/services/portal-overview");
    const { listClients } = await import("@/server/services/clients");
    const w = await world();
    const r = await createRequest(w.admin, w.a.id, req("Extrato"));
    await createRequest(w.admin, w.b.id, req("Outro"));
    await publishRequests(w.admin, w.a.id, { baseUrl: BASE });
    let o = (await portalOverview(w.admin))!;
    expect(o.awaiting).toBe(1);
    expect(o.draftRequests).toBe(1);
    await setRequestStatus(w.admin, r.id, { status: "EM_ANALISE", baseUrl: BASE });
    o = (await portalOverview(w.admin))!;
    expect(o.awaiting).toBe(0);
    expect(o.analysis).toBe(1);
    expect(o.activity[0]!.clientName).toBe("Empresa A");
    // operador sem vínculo/permissão não recebe o resumo
    expect(await portalOverview(w.op)).toBeNull();
    const list = await listClients(w.admin, {});
    const a = list.rows.find((x) => x.id === w.a.id)!;
    expect(a.portalOpen).toBe(1);
    expect(a.lastActivity).toBeTruthy();
    expect(list.rows.find((x) => x.id === w.b.id)!.portalOpen).toBe(0);
  });
});
