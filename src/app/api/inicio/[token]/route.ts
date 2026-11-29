import { NextResponse } from "next/server";
import { ValidationError } from "@/domain/permissions";
import {
  completePublicIntake,
  savePublicAnswers,
} from "@/server/services/pf-intake";

export const dynamic = "force-dynamic";

async function body(req: Request): Promise<unknown> {
  const text = await req.text();
  if (text.length > 200_000) throw new ValidationError("Dados muito grandes.");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new ValidationError("Dados inválidos.");
  }
}

function fail(e: unknown) {
  if (e instanceof ValidationError)
    return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
  return NextResponse.json(
    { ok: false, error: "Não foi possível salvar agora. Tente novamente." },
    { status: 500 },
  );
}

/** Salvamento automático: só as perguntas enviadas são alteradas. */
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const r = await savePublicAnswers(token, await body(req));
    return NextResponse.json({
      ok: true,
      savedAt: r.savedAt,
      answered: r.answered,
    });
  } catch (e) {
    return fail(e);
  }
}

/** A cliente decide enviar. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    await completePublicIntake(token, await body(req));
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
