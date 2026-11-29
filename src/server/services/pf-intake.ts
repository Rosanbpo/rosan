import { randomBytes } from "node:crypto";
import { ValidationError, assertCan, type Actor } from "@/domain/permissions";
import {
  INTAKE_QUESTION_BY_ID,
  INTAKE_SECTIONS,
  answeredCount,
  intakeStatus,
  sanitizeAnswers,
  type IntakeAnswers,
  type IntakeStatus,
} from "@/domain/pf-intake";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { ensurePfJourney } from "./pf-journey";

const DEFAULT_DAYS = 30;

async function loadJourney(actor: Actor, clientId: string) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const c = await prisma.client.findUniqueOrThrow({
    where: { id: clientId },
    select: { serviceLines: true },
  });
  if (!c.serviceLines.includes("CONSULTORIA_PF"))
    throw new ValidationError(
      "Este cliente não contratou a Consultoria Financeira Pessoa Física.",
    );
  return ensurePfJourney(actor, clientId);
}

const asAnswers = (v: unknown): IntakeAnswers => sanitizeAnswers(v);
const flat = (v: string | string[] | undefined | null) =>
  Array.isArray(v) ? v.join("; ") : (v ?? "");

export type IntakeRow = {
  id: string;
  label: string;
  section: string;
  answer: string; // como a cliente respondeu
  current: string; // valor atual (resposta + correções da gestora)
  edited: boolean;
  answered: boolean;
};

/** Formulário mais recente da cliente, com respostas por seção e histórico de correções. */
export async function getIntake(actor: Actor, clientId: string) {
  const j = await loadJourney(actor, clientId);
  const form = await prisma.pfIntakeForm.findFirst({
    where: { journeyId: j.id },
    orderBy: { generatedAt: "desc" },
    include: { edits: { orderBy: { createdAt: "desc" } } },
  });
  if (!form)
    return {
      status: "NAO_GERADO" as IntakeStatus,
      form: null,
      sections: [],
      edits: [],
    };
  const now = new Date();
  const answers = asAnswers(form.answers);
  const latest = new Map<string, string | null>();
  for (const e of [...form.edits].reverse())
    latest.set(e.questionId, e.newValue);
  const sections = INTAKE_SECTIONS.map((s) => ({
    key: s.key,
    title: s.title,
    rows: s.questions.map<IntakeRow>((qn) => {
      const orig = flat(answers[qn.id]);
      const edited = latest.has(qn.id);
      const current = edited ? (latest.get(qn.id) ?? "") : orig;
      return {
        id: qn.id,
        label: `${qn.n}. ${qn.label}`,
        section: s.title,
        answer: orig,
        current,
        edited,
        answered: current.trim() !== "",
      };
    }),
  }));
  const total = INTAKE_SECTIONS.reduce((n, s) => n + s.questions.length, 0);
  return {
    status: intakeStatus(form),
    form: {
      id: form.id,
      token: form.token,
      generatedAt: form.generatedAt,
      sentAt: form.sentAt,
      lastSavedAt: form.lastSavedAt,
      completedAt: form.completedAt,
      expiresAt: form.expiresAt,
      revoked: !!form.revokedAt,
      expired: !form.revokedAt && form.expiresAt < now,
      answered: answeredCount(answers),
      total,
    },
    sections,
    edits: form.edits.map((e) => ({
      id: e.id,
      questionId: e.questionId,
      label: INTAKE_QUESTION_BY_ID.get(e.questionId)?.label ?? e.questionId,
      oldValue: e.oldValue,
      newValue: e.newValue,
      note: e.note,
      createdAt: e.createdAt,
    })),
  };
}

/** Gera um link novo. Se havia um em preenchimento, as respostas seguem para o novo link e o antigo é revogado. */
export async function generateIntakeLink(
  actor: Actor,
  clientId: string,
  days = DEFAULT_DAYS,
) {
  const j = await loadJourney(actor, clientId);
  if (!Number.isInteger(days) || days < 1 || days > 365)
    throw new ValidationError("Validade do link inválida.");
  const last = await prisma.pfIntakeForm.findFirst({
    where: { journeyId: j.id },
    orderBy: { generatedAt: "desc" },
  });
  if (last?.completedAt)
    throw new ValidationError(
      "O formulário já foi respondido. As respostas continuam disponíveis para consulta.",
    );
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + days * 86_400_000);
  return prisma.$transaction(async (tx) => {
    if (last && !last.revokedAt)
      await tx.pfIntakeForm.update({
        where: { id: last.id },
        data: { revokedAt: new Date() },
      });
    const form = await tx.pfIntakeForm.create({
      data: {
        journeyId: j.id,
        token,
        expiresAt,
        createdById: actor.userId,
        answers: last ? (last.answers ?? {}) : {},
        firstSavedAt: last?.firstSavedAt,
        lastSavedAt: last?.lastSavedAt,
        sentAt: null,
      },
    });
    await tx.pfJourneyEvent.create({
      data: {
        journeyId: j.id,
        actorId: actor.userId,
        summary: last
          ? "Novo link do formulário de início gerado (o anterior foi revogado)"
          : "Link do formulário de início gerado",
      },
    });
    return { token: form.token };
  });
}

export async function markIntakeSent(actor: Actor, clientId: string) {
  const j = await loadJourney(actor, clientId);
  const form = await prisma.pfIntakeForm.findFirst({
    where: { journeyId: j.id, revokedAt: null },
    orderBy: { generatedAt: "desc" },
  });
  if (!form) throw new ValidationError("Gere o link primeiro.");
  await prisma.$transaction([
    prisma.pfIntakeForm.update({
      where: { id: form.id },
      data: { sentAt: new Date() },
    }),
    prisma.pfJourneyEvent.create({
      data: {
        journeyId: j.id,
        actorId: actor.userId,
        summary: "Link do formulário de início marcado como enviado",
      },
    }),
  ]);
}

export async function revokeIntakeLink(actor: Actor, clientId: string) {
  const j = await loadJourney(actor, clientId);
  const form = await prisma.pfIntakeForm.findFirst({
    where: { journeyId: j.id, revokedAt: null, completedAt: null },
    orderBy: { generatedAt: "desc" },
  });
  if (!form) throw new ValidationError("Não há link ativo para revogar.");
  await prisma.$transaction([
    prisma.pfIntakeForm.update({
      where: { id: form.id },
      data: { revokedAt: new Date() },
    }),
    prisma.pfJourneyEvent.create({
      data: {
        journeyId: j.id,
        actorId: actor.userId,
        summary: "Link do formulário de início revogado",
      },
    }),
  ]);
}

/** Correção ou complemento feito pela gestora. A resposta original fica preservada. */
export async function saveIntakeEdit(
  actor: Actor,
  clientId: string,
  questionId: string,
  value: string,
  note?: string,
) {
  const j = await loadJourney(actor, clientId);
  const def = INTAKE_QUESTION_BY_ID.get(questionId);
  if (!def) throw new ValidationError("Pergunta inválida.");
  const form = await prisma.pfIntakeForm.findFirst({
    where: { journeyId: j.id },
    orderBy: { generatedAt: "desc" },
    include: {
      edits: { orderBy: { createdAt: "desc" }, take: 1, where: { questionId } },
    },
  });
  if (!form) throw new ValidationError("O formulário ainda não foi gerado.");
  const newValue = value.trim().slice(0, 4000);
  const original = flat(asAnswers(form.answers)[questionId]);
  const previous = form.edits[0] ? (form.edits[0].newValue ?? "") : original;
  if (newValue === previous) return;
  await prisma.pfIntakeEdit.create({
    data: {
      formId: form.id,
      questionId,
      oldValue: previous || null,
      newValue: newValue || null,
      note: note?.trim().slice(0, 500) || null,
      byUserId: actor.userId,
    },
  });
}

/* ---------- Lado público (sem login): tudo é validado pelo token ---------- */

export type PublicState =
  | { kind: "invalid" }
  | { kind: "revoked" }
  | { kind: "expired" }
  | {
      kind: "open" | "done";
      firstName: string;
      answers: IntakeAnswers;
      lastSavedAt: Date | null;
    };

async function byToken(token: string) {
  if (typeof token !== "string" || token.length < 30 || token.length > 80)
    return null;
  return prisma.pfIntakeForm.findUnique({
    where: { token },
    include: { journey: { include: { client: true } } },
  });
}

export async function getPublicIntake(token: string): Promise<PublicState> {
  const f = await byToken(token);
  if (!f) return { kind: "invalid" };
  if (f.revokedAt && !f.completedAt) return { kind: "revoked" };
  if (!f.completedAt && f.expiresAt < new Date()) return { kind: "expired" };
  const answers = asAnswers(f.answers);
  const own = flat(answers.q2) || flat(answers.q1);
  return {
    kind: f.completedAt ? "done" : "open",
    firstName: (own || f.journey.client.tradeName).split(" ")[0],
    answers,
    lastSavedAt: f.lastSavedAt,
  };
}

/** Salva respostas parciais. Só altera as perguntas enviadas; nunca apaga as demais. */
export async function savePublicAnswers(token: string, raw: unknown) {
  const f = await byToken(token);
  if (!f || (f.revokedAt && !f.completedAt))
    throw new ValidationError("Link inválido.");
  if (f.completedAt) throw new ValidationError("Formulário já enviado.");
  if (f.expiresAt < new Date()) throw new ValidationError("Link expirado.");
  const incoming =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const clean = sanitizeAnswers(incoming);
  const merged: IntakeAnswers = { ...asAnswers(f.answers) };
  for (const id of Object.keys(incoming)) {
    if (!INTAKE_QUESTION_BY_ID.has(id)) continue;
    if (id in clean) merged[id] = clean[id];
    else delete merged[id]; // a cliente apagou a resposta
  }
  const now = new Date();
  const res = await prisma.pfIntakeForm.updateMany({
    where: { id: f.id, completedAt: null, revokedAt: null },
    data: {
      answers: merged,
      lastSavedAt: now,
      firstSavedAt: f.firstSavedAt ?? now,
    },
  });
  if (res.count !== 1) throw new ValidationError("Formulário indisponível.");
  return { savedAt: now, answered: answeredCount(merged) };
}

/** A cliente decide finalizar. Alimenta o cadastro só onde estiver vazio. */
export async function completePublicIntake(token: string, raw?: unknown) {
  if (raw) await savePublicAnswers(token, raw);
  const f = await byToken(token);
  if (!f || f.revokedAt) throw new ValidationError("Link inválido.");
  if (f.completedAt) return;
  const answers = asAnswers(f.answers);
  if (!flat(answers.q1))
    throw new ValidationError("Informe seu nome completo para enviar.");
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.pfIntakeForm.update({
      where: { id: f.id },
      data: {
        completedAt: now,
        lastSavedAt: f.lastSavedAt ?? now,
        firstSavedAt: f.firstSavedAt ?? now,
      },
    });
    const phone = flat(answers.q4).trim();
    if (phone && !f.journey.client.contactPhone)
      await tx.client.update({
        where: { id: f.journey.clientId },
        data: { contactPhone: phone.slice(0, 40) },
      });
    const profession = flat(answers.q5).trim();
    const prof = await tx.pfProfile.findUnique({
      where: { journeyId: f.journeyId },
    });
    if (profession && !prof?.profession)
      await tx.pfProfile.upsert({
        where: { journeyId: f.journeyId },
        create: {
          journeyId: f.journeyId,
          profession: profession.slice(0, 120),
        },
        update: { profession: profession.slice(0, 120) },
      });
    await tx.pfJourneyEvent.create({
      data: {
        journeyId: f.journeyId,
        summary: "Cliente enviou o formulário de início",
      },
    });
  });
}
