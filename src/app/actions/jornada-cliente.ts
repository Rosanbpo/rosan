"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ForbiddenError, NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { getActor } from "@/server/context";
import * as j from "@/server/services/client-journey";

async function run(clientId: string, fn: (a: Actor) => Promise<string>): Promise<never> {
  let kind: "ok" | "erro" = "ok", msg = "";
  try {
    const actor = await getActor();
    if (!actor) return redirect("/login");
    msg = await fn(actor);
  } catch (e) {
    unstable_rethrow(e);
    kind = "erro";
    msg = e instanceof ValidationError || e instanceof ForbiddenError || e instanceof NotFoundError ? e.message : "Não foi possível concluir. Tente novamente.";
    if (kind === "erro" && !(e instanceof ValidationError || e instanceof ForbiddenError || e instanceof NotFoundError)) console.error("[jornada-cliente]", e);
  }
  revalidatePath("/", "layout");
  return redirect(`/clientes/${clientId}?aba=jornadaportal&${kind}=${encodeURIComponent(msg)}`);
}
const obj = (fd: FormData) => Object.fromEntries([...fd.entries()]);

export async function applyDefaultJourneyAction(clientId: string) {
  return run(clientId, async (a) => { await j.applyDefaultJourney(a, clientId); return "Jornada padrão criada. Ajuste o que precisar para este cliente."; });
}
export async function addStageAction(clientId: string, fd: FormData) {
  return run(clientId, async (a) => { await j.addStage(a, clientId, obj(fd)); return "Etapa incluída."; });
}
export async function updateStageAction(clientId: string, id: string, fd: FormData) {
  return run(clientId, async (a) => { await j.updateStage(a, id, { ...obj(fd), visible: fd.get("visible") === "on" }); return "Etapa salva. O portal já reflete."; });
}
export async function moveStageAction(clientId: string, id: string, dir: "up" | "down") {
  return run(clientId, async (a) => { await j.moveStage(a, id, dir); return "Ordem atualizada."; });
}
export async function deleteStageAction(clientId: string, id: string) {
  return run(clientId, async (a) => { await j.deleteStage(a, id); return "Etapa removida."; });
}
