import { randomBytes } from "crypto";
import { ALL_QUESTIONS, displayAnswer, missingQuestions, readAnswers, type Answers } from "@/domain/diagnosis-form";
import { assertCan, NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { isValidCnpj } from "../validation";
import { recordAudit } from "./audit";
import { todayDate } from "./diagnostico-lead";

const LINK_DAYS = 30;

async function ownLead(actor: Actor, leadId: string) {
  assertCan(actor, "crm.manage");
  const lead = await prisma.lead.findFirst({ where: { id: leadId, organizationId: actor.organizationId }, select: { id: true } });
  if (!lead) throw new NotFoundError("Lead não encontrado.");
}

/** Gera (ou renova) o link para o lead responder o diagnóstico. */
export async function createLeadDiagnosisLink(actor: Actor, leadId: string) {
  await ownLead(actor, leadId);
  const token = randomBytes(24).toString("base64url");
  await prisma.lead.update({ where: { id: leadId }, data: { diagnosticToken: token, diagnosticTokenAt: new Date() } });
  return token;
}

export async function revokeLeadDiagnosisLink(actor: Actor, leadId: string) {
  await ownLead(actor, leadId);
  await prisma.lead.update({ where: { id: leadId }, data: { diagnosticToken: null, diagnosticTokenAt: null } });
}

/** Página pública: devolve só o nome do lead e o rascunho dele. */
export async function leadByDiagnosisToken(token: string) {
  if (!token || token.length < 20) return null;
  const lead = await prisma.lead.findUnique({ where: { diagnosticToken: token }, select: { id: true, organizationId: true, companyName: true, contactName: true, ownerId: true, notes: true, diagnosticTokenAt: true, diagnosticDraft: true } });
  if (!lead) return null;
  if (lead.diagnosticTokenAt && Date.now() - lead.diagnosticTokenAt.getTime() > LINK_DAYS * 86_400_000) return null;
  return lead;
}

export async function submitLeadDiagnosisByToken(token: string, raw: unknown) {
  const lead = await leadByDiagnosisToken(token);
  if (!lead) throw new NotFoundError("Link inválido ou expirado. Peça um novo link.");
  const answers: Answers = readAnswers(raw as Record<string, unknown>);
  const fail = async (message: string): Promise<never> => {
    await prisma.lead.update({ where: { id: lead.id }, data: { diagnosticDraft: answers as unknown as object } });
    throw new ValidationError(message);
  };
  const missing = missingQuestions(answers);
  if (missing.length) await fail(`Faltam respostas: ${missing.slice(0, 4).map((q) => q.label.replace(/\?$/, "")).join("; ")}${missing.length > 4 ? ` e mais ${missing.length - 4}` : ""}.`);
  const cnpj = typeof answers.cnpj === "string" ? answers.cnpj : "";
  if (!isValidCnpj(cnpj)) await fail("O CNPJ informado parece inválido. Confira os números.");

  const list = ALL_QUESTIONS.map((q) => ({ pergunta: q.label, resposta: displayAnswer(answers, q) })).filter((a) => a.resposta);
  const str = (k: string) => (typeof answers[k] === "string" ? (answers[k] as string).trim() : "");
  const today = new Date().toLocaleDateString("pt-BR", { timeZone: process.env.APP_TIMEZONE || "America/Sao_Paulo" });
  const line = `Diagnóstico respondido pelo link em ${today}.`;
  await prisma.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id: lead.id },
      data: {
        companyName: str("companyName") || undefined,
        contactName: str("contactName") || undefined,
        contactPhone: str("contactPhone") || undefined,
        contactEmail: str("contactEmail").toLowerCase() || undefined,
        cnpj: cnpj || undefined,
        diagnosticAnswers: list,
        diagnosticDraft: undefined,
        diagnosticSubmittedAt: new Date(),
        nextAction: "Retornar contato do diagnóstico",
        nextActionAt: todayDate(),
        notes: lead.notes ? `${lead.notes}\n${line}` : line,
      },
    });
    if (lead.ownerId) await tx.leadActivity.create({ data: { leadId: lead.id, authorId: lead.ownerId, kind: "NOTA", body: "O lead respondeu o diagnóstico pelo link." } });
    await recordAudit(tx, { organizationId: lead.organizationId, actorId: null, entityType: "Lead", entityId: lead.id, action: "LEAD_DIAGNOSIS_SUBMITTED", summary: "Lead respondeu o diagnóstico pelo link" });
  });
}
