import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { diagnosticoSchema, saveDiagnosticoLead } from "@/server/services/diagnostico-lead";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorized(request: Request): boolean {
  const secret = process.env.DIAGNOSTICO_TOKEN;
  if (!secret || secret.length < 16) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/** Recebe leads do Diagnóstico Financeiro gratuito. Exige Authorization: Bearer <DIAGNOSTICO_TOKEN>. */
export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = diagnosticoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos", campos: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 });
  }
  try {
    const result = await saveDiagnosticoLead(parsed.data);
    if (!result) return NextResponse.json({ error: "Responsável não encontrado na Central" }, { status: 500 });
    return NextResponse.json({ ok: true, leadId: result.leadId });
  } catch {
    return NextResponse.json({ error: "Erro ao salvar o lead" }, { status: 500 });
  }
}
