import { NextResponse } from "next/server";
import { getPortalSession } from "@/server/portal-session";
import { portalReportFile } from "@/server/services/client-reports";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getPortalSession();
  if (!s) return new NextResponse("Não autorizado", { status: 401 });
  const { id } = await params;
  try {
    const r = await portalReportFile(s, id);
    return new NextResponse(new Uint8Array(r.data), { headers: { "content-type": r.contentType, "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(r.fileName)}`, "x-content-type-options": "nosniff", "cache-control": "private, no-store" } });
  } catch {
    return new NextResponse("Não encontrado", { status: 404 });
  }
}
