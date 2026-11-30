"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ForbiddenError, NotFoundError, ValidationError } from "@/domain/permissions";
import { getActor } from "@/server/context";
import { portalBaseUrl, portalPath } from "@/server/portal-session";
import { addReport, deleteDraftReport, publishClosing, publishReports, withdrawReport } from "@/server/services/client-reports";
import { addInternalNote, createRequest, deleteDraft, publishRequests, setRequestStatus, updateRequest } from "@/server/services/client-requests";
import { retryFailedMails } from "@/server/services/notify";
import type { Actor } from "@/domain/permissions";

/** Endereço do portal usado nos e-mails (ex.: https://portal.rosanfinancas.com.br). */
async function portalRoot() {
  return `${await portalBaseUrl()}${portalPath("/portal").replace(/\/$/, "")}`;
}

function back(clientId: string, aba: string, kind: "ok" | "erro", msg: string, extra = ""): never {
  revalidatePath("/", "layout");
  redirect(`/clientes/${clientId}?aba=${aba}&${kind}=${encodeURIComponent(msg)}${extra}`);
}

async function run(clientId: string, aba: string, fn: (a: Actor) => Promise<string>): Promise<never> {
  let msg: string;
  try {
    const actor = await getActor();
    if (!actor) return redirect("/login");
    msg = await fn(actor);
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ValidationError || e instanceof ForbiddenError || e instanceof NotFoundError) return back(clientId, aba, "erro", e.message);
    console.error("[portal-publicacao]", e);
    return back(clientId, aba, "erro", "Não foi possível concluir. Tente novamente.");
  }
  return back(clientId, aba, "ok", msg);
}

const sent = (n: number) => (n === 0 ? " Nenhum usuário do portal está ativo para receber o e-mail." : n === 1 ? " E-mail enviado ao cliente." : ` E-mail enviado a ${n} usuários do portal.`);

export async function createRequestAction(clientId: string, fd: FormData) {
  return run(clientId, "solicitacoes", async (a) => { await createRequest(a, clientId, Object.fromEntries(fd.entries())); return "Rascunho salvo. O cliente só vê depois que você publicar."; });
}
export async function updateRequestAction(clientId: string, id: string, fd: FormData) {
  return run(clientId, "solicitacoes", async (a) => { await updateRequest(a, id, Object.fromEntries(fd.entries()), { baseUrl: await portalRoot(), notifyClient: fd.get("avisar") === "on" }); return "Solicitação atualizada."; });
}
export async function deleteDraftAction(clientId: string, id: string) {
  return run(clientId, "solicitacoes", async (a) => { await deleteDraft(a, id); return "Rascunho excluído."; });
}
export async function publishRequestsAction(clientId: string) {
  return run(clientId, "solicitacoes", async (a) => { const r = await publishRequests(a, clientId, { baseUrl: await portalRoot() }); return `${r.published} pendência(s) publicada(s) no portal.${sent(r.recipients)}`; });
}
const STATUS_MSG: Record<string, string> = { PUBLICADA: "Pendência reaberta (Pendente).", EM_ANALISE: "Status alterado para Em análise pela Rosan. O portal já reflete.", CONCLUIDA: "Pendência concluída. O portal já reflete.", CANCELADA: "Pendência cancelada." };
export async function setRequestStatusAction(clientId: string, id: string, fd: FormData) {
  const status = String(fd.get("status") ?? "") as "PUBLICADA" | "EM_ANALISE" | "CONCLUIDA" | "CANCELADA";
  return run(clientId, "solicitacoes", async (a) => {
    await setRequestStatus(a, id, { status, note: String(fd.get("note") ?? ""), notifyClient: fd.get("avisar") === "on", baseUrl: await portalRoot() });
    return STATUS_MSG[status] ?? "Status atualizado.";
  });
}
export async function internalNoteAction(clientId: string, id: string, fd: FormData) {
  return run(clientId, "solicitacoes", async (a) => { await addInternalNote(a, id, String(fd.get("note") ?? "")); return "Nota interna salva (o cliente não vê)."; });
}
export async function addReportAction(clientId: string, fd: FormData) {
  return run(clientId, "relatorios", async (a) => {
    const file = fd.get("arquivo");
    if (!(file instanceof File) || file.size === 0) throw new ValidationError("Selecione o arquivo do relatório.");
    await addReport(a, clientId, { competence: String(fd.get("competence") ?? ""), type: String(fd.get("type") ?? ""), title: String(fd.get("title") ?? ""), description: String(fd.get("description") ?? ""), fileName: file.name, contentType: file.type, data: Buffer.from(await file.arrayBuffer()) });
    return "Relatório anexado como rascunho. Publique para o cliente ver.";
  });
}
export async function publishReportsAction(clientId: string) {
  return run(clientId, "relatorios", async (a) => { const r = await publishReports(a, clientId, { baseUrl: await portalRoot() }); return `${r.published} relatório(s) publicado(s) no portal.${sent(r.recipients)}`; });
}
export async function withdrawReportAction(clientId: string, id: string) {
  return run(clientId, "relatorios", async (a) => { await withdrawReport(a, id); return "Relatório retirado do portal. O arquivo continua guardado."; });
}
export async function deleteReportAction(clientId: string, id: string) {
  return run(clientId, "relatorios", async (a) => { await deleteDraftReport(a, id); return "Rascunho excluído."; });
}

export async function publishClosingAction(clientId: string, fd: FormData) {
  return run(clientId, "portal", async (a) => { const r = await publishClosing(a, clientId, String(fd.get("competence") ?? ""), { baseUrl: await portalRoot(), note: String(fd.get("note") ?? "") }); return `Fechamento disponibilizado no portal.${sent(r.recipients)}`; });
}

export async function retryMailsAction(clientId: string, id?: string) {
  return run(clientId, "portal", async (a) => { const r = await retryFailedMails(a, id); return r.sent + r.failed === 0 ? "Nada para reenviar." : `Reenvio: ${r.sent} enviado(s), ${r.failed} com falha.`; });
}
