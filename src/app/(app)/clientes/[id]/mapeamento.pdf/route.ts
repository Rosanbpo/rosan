import { getActor } from "@/server/context";
import { prisma } from "@/server/db";
import { getDiagnosis } from "@/server/services/diagnosis";
import { mappingPdf } from "@/server/pdf/mapping-pdf";
import type { Answers } from "@/domain/diagnosis-form";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor) return new Response("Faça login para baixar.", { status: 401 });
  const { id } = await params;
  const diag = await getDiagnosis(actor, id).catch(() => null);
  const answers = diag?.answers as Answers | null | undefined;
  if (!diag || !answers || typeof answers !== "object" || Array.isArray(answers) || answers.__draft) return new Response("Este cliente ainda não tem respostas de mapeamento.", { status: 404 });
  const client = await prisma.client.findFirst({ where: { id, organizationId: actor.organizationId }, select: { tradeName: true } });
  const name = client?.tradeName ?? "cliente";
  const bytes = await mappingPdf({ company: name, answers, submittedAt: diag.submittedAt, origin: new URL(req.url).host });
  const file = `mapeamento-${name.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "cliente"}.pdf`;
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store" } });
}
