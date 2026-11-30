"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ForbiddenError, NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { getActor } from "@/server/context";
import { portalBaseUrl, portalPath } from "@/server/portal-session";
import * as meetings from "@/server/services/meetings";
import * as minutes from "@/server/services/minutes";
import type { MeetingStatus } from "@/domain/meetings";

async function portalRoot() {
  return `${await portalBaseUrl()}${portalPath("/portal").replace(/\/$/, "")}`;
}

function back(clientId: string, kind: "ok" | "erro", msg: string, extra = ""): never {
  revalidatePath("/", "layout");
  redirect(`/clientes/${clientId}?aba=reunioes${extra}&${kind}=${encodeURIComponent(msg)}`);
}

async function run(clientId: string, fn: (a: Actor) => Promise<string | { msg: string; extra?: string }>): Promise<never> {
  let out: string | { msg: string; extra?: string };
  try {
    const actor = await getActor();
    if (!actor) return redirect("/login");
    out = await fn(actor);
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ValidationError || e instanceof ForbiddenError || e instanceof NotFoundError) return back(clientId, "erro", e.message);
    console.error("[atas]", e);
    return back(clientId, "erro", "Não foi possível concluir. Tente novamente.");
  }
  return typeof out === "string" ? back(clientId, "ok", out) : back(clientId, "ok", out.msg, out.extra ?? "");
}

const obj = (fd: FormData) => Object.fromEntries([...fd.entries()]);
const minuteQ = (id: string) => `&ata=${id}`;

export async function createMeetingAction(clientId: string, fd: FormData) {
  return run(clientId, async (a) => { await meetings.createMeeting(a, clientId, obj(fd), { baseUrl: await portalRoot(), notify: fd.get("avisar") === "on" }); return "Reunião cadastrada. Ela já aparece no portal do cliente."; });
}
export async function updateMeetingAction(clientId: string, id: string, fd: FormData) {
  return run(clientId, async (a) => { await meetings.updateMeeting(a, id, obj(fd), { baseUrl: await portalRoot() }); return "Reunião atualizada. O portal já reflete e o cliente foi avisado das mudanças importantes."; });
}
export async function meetingStatusAction(clientId: string, id: string, status: MeetingStatus, fd: FormData) {
  return run(clientId, async (a) => { await meetings.setMeetingStatus(a, id, status, { baseUrl: await portalRoot(), reason: String(fd.get("reason") ?? "") }); return status === "CANCELADA" ? "Reunião cancelada e cliente avisado." : "Reunião marcada como realizada."; });
}

export async function createMinuteAction(clientId: string, fd: FormData) {
  return run(clientId, async (a) => { const m = await minutes.createMinute(a, clientId, obj(fd)); return { msg: "Ata criada.", extra: minuteQ(m.id) }; });
}
export async function updateMinuteAction(clientId: string, id: string, fd: FormData) {
  return run(clientId, async (a) => { await minutes.updateMinute(a, id, obj(fd)); return { msg: "Ata salva. O registro interno nunca aparece no portal.", extra: minuteQ(id) }; });
}
export async function addAgreementAction(clientId: string, minuteId: string, fd: FormData) {
  return run(clientId, async (a) => { await minutes.addAgreement(a, minuteId, obj(fd)); return { msg: "Acordo registrado.", extra: minuteQ(minuteId) }; });
}
export async function updateAgreementAction(clientId: string, minuteId: string, id: string, fd: FormData) {
  return run(clientId, async (a) => { await minutes.updateAgreement(a, id, obj(fd)); return { msg: "Acordo atualizado.", extra: minuteQ(minuteId) }; });
}
export async function deleteAgreementAction(clientId: string, minuteId: string, id: string) {
  return run(clientId, async (a) => { await minutes.deleteAgreement(a, id); return { msg: "Acordo removido.", extra: minuteQ(minuteId) }; });
}
export async function shareAgreementAction(clientId: string, minuteId: string, id: string, marked: boolean) {
  return run(clientId, async (a) => { await minutes.markAgreementShare(a, id, marked); return { msg: marked ? "Marcado para compartilhar. Ainda não está no portal: publique depois de revisar." : "Desmarcado.", extra: minuteQ(minuteId) }; });
}
export async function agreementTaskAction(clientId: string, minuteId: string, agreementId: string, fd: FormData) {
  return run(clientId, async (a) => { const r = await minutes.createAgreementTask(a, agreementId, obj(fd)); return { msg: r.duplicate ? "Essa tarefa já existe para este acordo. Nada foi duplicado." : "Tarefa criada.", extra: minuteQ(minuteId) }; });
}
export async function publishCommitmentsAction(clientId: string, minuteId: string) {
  return run(clientId, async (a) => { const r = await minutes.publishCommitments(a, minuteId, { baseUrl: await portalRoot() }); return { msg: `Publicado no portal: ${r.agreements} acordo(s) e ${r.tasks} tarefa(s) do cliente.${r.recipients === 0 ? " Nenhum usuário do portal ativo para receber o e-mail." : " O cliente foi avisado por e-mail."}`, extra: minuteQ(minuteId) }; });
}
export async function unpublishAgreementAction(clientId: string, minuteId: string, id: string) {
  return run(clientId, async (a) => { await minutes.unpublishAgreement(a, id); return { msg: "Acordo retirado do portal.", extra: minuteQ(minuteId) }; });
}
