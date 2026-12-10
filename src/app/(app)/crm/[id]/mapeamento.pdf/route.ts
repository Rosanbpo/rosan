import { getActor } from "@/server/context";
import { can } from "@/domain/permissions";
import { getLead } from "@/server/services/leads";
import { mappingPdf } from "@/server/pdf/mapping-pdf";
import type { Answers } from "@/domain/diagnosis-form";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor) return new Response("Faça login para baixar.", { status: 401 });
  if (!can(actor, "crm.manage")) return new Response("Sem permissão.", { status: 403 });
  const { id } = await params;
  const lead = await getLead(actor, id).catch(() => null);
  const answers = lead?.mappingAnswers;
  if (!lead || !answers || typeof answers !== "object" || Array.isArray(answers)) return new Response("Este lead ainda não respondeu o mapeamento.", { status: 404 });
  const bytes = await mappingPdf({ company: lead.companyName, answers: answers as Answers, submittedAt: lead.mappingSubmittedAt, origin: new URL(req.url).host });
  const file = `mapeamento-${lead.companyName.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "lead"}.pdf`;
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store" } });
}
