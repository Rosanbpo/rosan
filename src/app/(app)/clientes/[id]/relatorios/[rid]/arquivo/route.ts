import { NextResponse } from "next/server";
import { getActor } from "@/server/context";
import { reportFileForStaff } from "@/server/services/client-reports";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; rid: string }> }) {
  const actor = await getActor();
  if (!actor) return new NextResponse("Não autorizado", { status: 401 });
  const { id, rid } = await params;
  try {
    const r = await reportFileForStaff(actor, rid);
    if (r.clientId !== id) return new NextResponse("Não encontrado", { status: 404 });
    return new NextResponse(new Uint8Array(r.data), { headers: { "content-type": r.contentType, "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(r.fileName)}`, "x-content-type-options": "nosniff", "cache-control": "private, no-store" } });
  } catch {
    return new NextResponse("Não encontrado", { status: 404 });
  }
}
