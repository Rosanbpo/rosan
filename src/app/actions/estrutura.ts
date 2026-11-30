"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { getActor } from "@/server/context";
import { NotFoundError, ValidationError } from "@/domain/permissions";
import { createManualItem, deleteManualItem, linkItems, reviewInventoryItem, runSurvey } from "@/server/services/inventory";

const friendlyError = (e: unknown) => (e instanceof ValidationError || e instanceof NotFoundError ? e.message : null);

async function actorOrThrow() {
  const a = await getActor();
  if (!a) redirect("/login");
  return a;
}
const back = (fd: FormData, fallback = "/estrutura") => {
  const to = String(fd.get("voltar") ?? "");
  return to.startsWith("/estrutura") ? to : fallback;
};
const withMsg = (url: string, key: "ok" | "erro", msg: string) => `${url}${url.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`;

export async function surveyAction(fd: FormData): Promise<void> {
  let r = "";
  try {
    const s = await runSurvey(await actorOrThrow());
    r = withMsg(back(fd), "ok", `Levantamento feito: ${s.total} itens (${s.created} novos, ${s.updated} atualizados, ${s.duplicates} duplicidades).`);
  } catch (e) {
    unstable_rethrow(e);
    const m = friendlyError(e);
    if (!m) throw e;
    r = withMsg(back(fd), "erro", m);
  }
  redirect(r);
}

export async function reviewItemAction(id: string, fd: FormData): Promise<void> {
  const url = `/estrutura/item/${id}`;
  let r = withMsg(url, "ok", "Salvo.");
  try {
    const raw: Record<string, unknown> = {};
    for (const k of ["validation", "pendencies", "suggestions", "notes", "decision", "implStatus"]) if (fd.has(k)) raw[k] = fd.get(k);
    if (fd.has("form")) raw.needsCentralize = fd.get("needsCentralize") === "on";
    await reviewInventoryItem(await actorOrThrow(), id, raw);
  } catch (e) {
    unstable_rethrow(e);
    const m = friendlyError(e);
    if (!m) throw e;
    r = withMsg(url, "erro", m);
  }
  redirect(r);
}

export async function createItemAction(fd: FormData): Promise<void> {
  let r = "";
  try {
    const item = await createManualItem(await actorOrThrow(), Object.fromEntries(fd.entries()));
    r = withMsg(`/estrutura/item/${item.id}`, "ok", "Item cadastrado.");
  } catch (e) {
    unstable_rethrow(e);
    const m = friendlyError(e);
    if (!m) throw e;
    r = withMsg(back(fd), "erro", m);
  }
  redirect(r);
}

export async function deleteItemAction(id: string, fd: FormData): Promise<void> {
  let r = withMsg(back(fd, "/estrutura/auditoria"), "ok", "Item removido.");
  try {
    await deleteManualItem(await actorOrThrow(), id);
  } catch (e) {
    unstable_rethrow(e);
    const m = friendlyError(e);
    if (!m) throw e;
    r = withMsg(`/estrutura/item/${id}`, "erro", m);
  }
  redirect(r);
}

export async function linkItemAction(id: string, on: boolean, fd: FormData): Promise<void> {
  const url = `/estrutura/item/${id}`;
  let r = url;
  try {
    await linkItems(await actorOrThrow(), id, String(fd.get("toId") ?? ""), on);
  } catch (e) {
    unstable_rethrow(e);
    const m = friendlyError(e);
    if (!m) throw e;
    r = withMsg(url, "erro", m);
  }
  redirect(r);
}
