"use server";

import type { ActionState } from "@/lib/action-state";
import { formObject, runAction } from "@/server/action-utils";
import * as pf from "@/server/services/pf-journey";

const paths = (id: string) => ({
  revalidate: [`/clientes/${id}`, "/rosan-life"],
});

export async function savePfDatesAction(
  clientId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.savePfDates(a, clientId, formObject(fd));
  }, paths(clientId));
}
export async function setPfStatusAction(
  clientId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.setPfStatus(a, clientId, String(fd.get("status") ?? ""));
    return "Status atualizado.";
  }, paths(clientId));
}
export async function setPfContinuityAction(
  clientId: string,
  value: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.setPfContinuity(a, clientId, value);
    return "Continuidade registrada.";
  }, paths(clientId));
}
export async function togglePfItemAction(
  clientId: string,
  key: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.togglePfItem(a, clientId, key);
    return "Item atualizado.";
  }, paths(clientId));
}

export async function inviteRosanLifeAction(
  clientId: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    const r = await pf.inviteToRosanLife(a, clientId);
    return r.sent
      ? `Convite enviado para ${r.email}.`
      : `Convite criado, mas o e-mail não foi enviado. Copie e mande este link (vale 14 dias): ${r.link}`;
  }, paths(clientId));
}

export async function savePfStageAction(
  clientId: string,
  stage: number,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.savePfStage(a, clientId, stage, formObject(fd));
    return "Etapa atualizada.";
  }, paths(clientId));
}
export async function savePfMeetingAction(
  clientId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.savePfMeeting(a, clientId, formObject(fd));
    return "Reunião salva.";
  }, paths(clientId));
}
export async function deletePfMeetingAction(
  clientId: string,
  id: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.deletePfMeeting(a, clientId, id);
    return "Reunião excluída.";
  }, paths(clientId));
}
export async function savePfProfileAction(
  clientId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.savePfProfile(a, clientId, formObject(fd));
    return "Perfil salvo.";
  }, paths(clientId));
}
export async function savePfActionAction(
  clientId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.savePfAction(a, clientId, formObject(fd));
    return "Ação salva.";
  }, paths(clientId));
}
export async function deletePfActionAction(
  clientId: string,
  id: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    await pf.deletePfAction(a, clientId, id);
    return "Ação excluída.";
  }, paths(clientId));
}

import * as intake from "@/server/services/pf-intake";

export async function generateIntakeLinkAction(
  clientId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    const days = Number(fd.get("days") ?? 30);
    await intake.generateIntakeLink(a, clientId, days);
    return "Link gerado.";
  }, paths(clientId));
}
export async function markIntakeSentAction(
  clientId: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    await intake.markIntakeSent(a, clientId);
    return "Marcado como enviado.";
  }, paths(clientId));
}
export async function revokeIntakeLinkAction(
  clientId: string,
  _: ActionState,
): Promise<ActionState> {
  return runAction(async (a) => {
    await intake.revokeIntakeLink(a, clientId);
    return "Link revogado.";
  }, paths(clientId));
}
export async function saveIntakeEditAction(
  clientId: string,
  questionId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return runAction(async (a) => {
    await intake.saveIntakeEdit(
      a,
      clientId,
      questionId,
      String(fd.get("value") ?? ""),
      String(fd.get("note") ?? ""),
    );
    return "Registrado.";
  }, paths(clientId));
}
