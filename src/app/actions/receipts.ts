"use server";

import { revalidatePath } from "next/cache";
import { getActor } from "@/server/context";
import { ValidationError } from "@/domain/permissions";
import * as receipts from "@/server/services/receipts";

async function actorOrThrow() {
  const a = await getActor();
  if (!a) throw new Error("Não autorizado");
  return a;
}

export async function registerReceiptAction(clientId: string, competence: string, fd: FormData): Promise<void> {
  const raw = String(fd.get("amount") ?? "").trim().replace(/\./g, "").replace(",", ".");
  const amount = Number(raw);
  if (!raw || Number.isNaN(amount)) throw new ValidationError("Informe o valor recebido.");
  await receipts.registerReceipt(await actorOrThrow(), clientId, {
    competence,
    amount,
    receivedOn: String(fd.get("receivedOn") ?? ""),
    method: String(fd.get("method") ?? ""),
    note: String(fd.get("note") ?? ""),
  });
  revalidatePath(`/clientes/${clientId}`);
}

export async function removeReceiptAction(receiptId: string): Promise<void> {
  const r = await receipts.removeReceipt(await actorOrThrow(), receiptId);
  revalidatePath(`/clientes/${r.clientId}`);
}

export async function setInvoiceLinkAction(clientId: string, competence: string, fd: FormData): Promise<void> {
  await receipts.setInvoiceLink(await actorOrThrow(), clientId, competence, String(fd.get("url") ?? ""));
  revalidatePath(`/clientes/${clientId}`);
}
