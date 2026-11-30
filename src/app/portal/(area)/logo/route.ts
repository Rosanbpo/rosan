import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { getPortalSession } from "@/server/portal-session";

export const dynamic = "force-dynamic";

/** Logo da empresa do próprio usuário do portal. A empresa precisa estar entre as dele; nunca confia só no parâmetro. */
export async function GET(req: Request) {
  const s = await getPortalSession();
  if (!s) return new NextResponse("Não autorizado", { status: 401 });
  const wanted = new URL(req.url).searchParams.get("empresa");
  const client = s.clients.find((c) => c.id === wanted) ?? s.clients[0];
  if (!client) return new NextResponse("Não encontrado", { status: 404 });
  const logo = await prisma.clientLogo.findFirst({ where: { clientId: client.id, client: { organizationId: s.user.organizationId } } });
  if (!logo) return new NextResponse("Sem logo", { status: 404 });
  return new NextResponse(new Uint8Array(logo.data), { headers: { "content-type": logo.contentType, "x-content-type-options": "nosniff", "cache-control": "private, max-age=3600" } });
}
