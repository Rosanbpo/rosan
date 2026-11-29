import { dbDateToLocalDate, isValidLocalDate } from "@/domain/dates";
import { ValidationError, assertCan, type Actor } from "@/domain/permissions";
import {
  applyChanges,
  filledCount,
  originKey,
  type DocKind,
  type DocTemplate,
  type DocValues,
  type Row,
} from "@/domain/pf-docs";
import { templateFor } from "@/domain/pf-docs/index";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { recordAudit } from "./audit";
import { getIntake } from "./pf-intake";
import { ensurePfJourney, savePfMeeting } from "./pf-journey";

async function loadJourney(actor: Actor, clientId: string) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const c = await prisma.client.findUniqueOrThrow({
    where: { id: clientId },
    select: { serviceLines: true, tradeName: true },
  });
  if (!c.serviceLines.includes("CONSULTORIA_PF"))
    throw new ValidationError(
      "Este cliente não contratou a Consultoria Financeira Pessoa Física.",
    );
  const j = await ensurePfJourney(actor, clientId);
  return { j, client: c };
}

function tpl(kind: string): DocTemplate {
  const t = templateFor(kind);
  if (!t) throw new ValidationError("Documento inválido.");
  return t;
}

const asValues = (v: unknown): DocValues =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as DocValues) : {};

/** Valores iniciais de cada documento, a partir do que já existe na Central. Nada é inventado. */
async function seed(
  kind: DocKind,
  ctx: { journeyId: string; clientName: string; startDate: Date | null },
): Promise<DocValues> {
  const v: DocValues = {};
  if (kind === "ROTEIRO_1") {
    const meetings = await prisma.pfMeeting.findMany({
      where: { journeyId: ctx.journeyId },
    });
    const r1 = meetings.find((m) => m.kind === "REUNIAO_1");
    const r2 = meetings.find((m) => m.kind === "REUNIAO_2");
    v.cliente = ctx.clientName;
    const d1 = r1?.doneOn ?? r1?.plannedOn;
    if (d1) v.data = dbDateToLocalDate(d1);
    if (r1?.plannedTime) v.horario = r1.plannedTime;
    if (ctx.startDate) v.inicio = dbDateToLocalDate(ctx.startDate);
    if (r2?.plannedOn) v.f_segunda = dbDateToLocalDate(r2.plannedOn);
    v.f_resp = "Rosan Finanças";
  }
  if (kind === "PLANEJAMENTO") {
    v.cliente = ctx.clientName;
    v.responsavel = "Roberta Santana";
  }
  return v;
}

/** Respostas do formulário de início usadas como referência. Não são copiadas para os campos. */
async function intakeRefs(actor: Actor, clientId: string) {
  const out: Record<string, { label: string; value: string }> = {};
  const intake = await getIntake(actor, clientId);
  for (const s of intake.sections)
    for (const r of s.rows)
      out[r.id] = { label: r.label, value: r.current.trim() };
  return { refs: out, answered: intake.form?.answered ?? 0 };
}

export async function getDocument(
  actor: Actor,
  clientId: string,
  kind: string,
  version?: number,
) {
  const t = tpl(kind);
  const { j, client } = await loadJourney(actor, clientId);
  let latest = await prisma.pfDocument.findFirst({
    where: { journeyId: j.id, kind },
    orderBy: { version: "desc" },
  });
  if (!latest) {
    const values = await seed(kind as DocKind, {
      journeyId: j.id,
      clientName: client.tradeName,
      startDate: j.startDate,
    });
    // Fonte de renda declarada no formulário, quando houver.
    if (kind === "ROTEIRO_1") {
      const { refs } = await intakeRefs(actor, clientId);
      const fonte = refs.q9?.value;
      if (fonte)
        values.e2_renda = [
          {
            fonte,
            valor: refs.q11?.value ?? "",
            freq: refs.q10?.value ?? "",
            data: "",
            _o: "DECLARADA",
          },
        ];
    }
    latest = await prisma.pfDocument.create({
      data: {
        journeyId: j.id,
        kind,
        data: values,
        createdById: actor.userId,
        updatedById: actor.userId,
      },
    });
  }
  const versions = await prisma.pfDocument.findMany({
    where: { journeyId: j.id, kind },
    orderBy: { version: "desc" },
    select: { id: true, version: true, status: true, completedAt: true },
  });
  const doc =
    version && version !== latest.version
      ? await prisma.pfDocument.findFirst({
          where: { journeyId: j.id, kind, version },
        })
      : latest;
  if (!doc) throw new ValidationError("Versão não encontrada.");
  const revisions = await prisma.pfDocumentRevision.findMany({
    where: { documentId: doc.id },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  const ids = [
    ...new Set(
      [doc.createdById, doc.updatedById, doc.completedById, ...revisions.map((r) => r.userId)].filter(
        (x): x is string => !!x,
      ),
    ),
  ];
  const users = ids.length
    ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
    : [];
  const name = (id: string | null) => users.find((u) => u.id === id)?.name ?? null;
  const { refs, answered } = await intakeRefs(actor, clientId);
  const values = asValues(doc.data);
  return {
    template: t,
    isLatest: doc.id === latest.id,
    doc: {
      id: doc.id,
      version: doc.version,
      status: doc.status,
      values,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      updatedBy: name(doc.updatedById),
      completedAt: doc.completedAt,
      completedBy: name(doc.completedById),
    },
    progress: filledCount(t, values),
    versions: versions.map((x) => ({
      id: x.id,
      version: x.version,
      status: x.status,
      completedAt: x.completedAt,
    })),
    revisions: revisions.map((r) => ({
      id: r.id,
      at: r.createdAt,
      by: name(r.userId),
      summary: r.summary,
      changes: (Array.isArray(r.changes) ? r.changes : []) as { key: string; de: string; para: string }[],
    })),
    intake: { refs, answered },
  };
}

async function loadDoc(actor: Actor, clientId: string, docId: string) {
  const { j } = await loadJourney(actor, clientId);
  const doc = await prisma.pfDocument.findFirst({
    where: { id: docId, journeyId: j.id },
  });
  if (!doc) throw new ValidationError("Documento não encontrado.");
  return { j, doc, t: tpl(doc.kind) };
}

/** Salvamento automático: recebe só os campos alterados. */
export async function saveDocumentChanges(
  actor: Actor,
  clientId: string,
  docId: string,
  changes: unknown,
) {
  const { doc, t } = await loadDoc(actor, clientId, docId);
  if (doc.completedAt)
    throw new ValidationError(
      "Este documento está concluído. Reabra para editar; a versão atual fica preservada.",
    );
  const { next, changed } = applyChanges(t, asValues(doc.data), changes);
  if (changed.length === 0) return { savedAt: doc.updatedAt, changed: 0 };
  const row = await prisma.$transaction(async (tx) => {
    const res = await tx.pfDocument.updateMany({
      where: { id: doc.id, completedAt: null },
      data: { data: next, updatedById: actor.userId },
    });
    if (res.count !== 1) throw new ValidationError("Documento indisponível.");
    await tx.pfDocumentRevision.create({
      data: { documentId: doc.id, userId: actor.userId, changes: changed },
    });
    return tx.pfDocument.findUniqueOrThrow({ where: { id: doc.id } });
  });
  return { savedAt: row.updatedAt, changed: changed.length };
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Conclusão manual. Cada documento tem os seus efeitos na jornada. */
export async function completeDocument(
  actor: Actor,
  clientId: string,
  docId: string,
) {
  const { j, doc } = await loadDoc(actor, clientId, docId);
  if (doc.completedAt) throw new ValidationError("Documento já concluído.");
  const v = asValues(doc.data);
  if (doc.kind === "ROTEIRO_1") {
    const date = text(v.data);
    if (!isValidLocalDate(date))
      throw new ValidationError("Informe a data da reunião antes de concluir o roteiro.");
    const time = text(v.horario);
    const existing = await prisma.pfMeeting.findFirst({
      where: { journeyId: j.id, kind: "REUNIAO_1" },
    });
    await savePfMeeting(actor, clientId, {
      kind: "REUNIAO_1",
      status: "REALIZADA",
      plannedOn: existing?.plannedOn ? dbDateToLocalDate(existing.plannedOn) : date,
      doneOn: date,
      plannedTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : (existing?.plannedTime ?? ""),
      link: existing?.link ?? "",
      agenda: existing?.agenda ?? "",
      notes: existing?.notes ?? "",
      decisions: existing?.decisions ?? "",
      guidance: existing?.guidance ?? "",
      nextSteps: existing?.nextSteps ?? "",
    });
    const next = text(v.f_segunda);
    if (next) {
      if (!isValidLocalDate(next))
        throw new ValidationError("Data prevista da segunda reunião inválida.");
      const r2 = await prisma.pfMeeting.findFirst({
        where: { journeyId: j.id, kind: "REUNIAO_2" },
      });
      if (!r2)
        await savePfMeeting(actor, clientId, {
          kind: "REUNIAO_2",
          status: "PREVISTA",
          plannedOn: next,
        });
    }
  }
  await prisma.$transaction([
    prisma.pfDocument.update({
      where: { id: doc.id },
      data: {
        status: "CONCLUIDO",
        completedAt: new Date(),
        completedById: actor.userId,
        updatedById: actor.userId,
      },
    }),
    prisma.pfDocumentRevision.create({
      data: { documentId: doc.id, userId: actor.userId, summary: "Documento concluído", changes: [] },
    }),
    prisma.pfJourneyEvent.create({
      data: {
        journeyId: j.id,
        actorId: actor.userId,
        summary: `${tpl(doc.kind).title} concluído (versão ${doc.version})`,
      },
    }),
  ]);
  await recordAudit(prisma, {
    organizationId: actor.organizationId,
    actorId: actor.userId,
    entityType: "Client",
    entityId: clientId,
    clientId,
    action: "UPDATE",
    summary: `${tpl(doc.kind).title} concluído`,
  });
}

/** Reabre criando uma nova versão com o mesmo conteúdo. A versão concluída fica preservada. */
export async function reopenDocument(
  actor: Actor,
  clientId: string,
  docId: string,
) {
  const { j, doc } = await loadDoc(actor, clientId, docId);
  if (!doc.completedAt)
    throw new ValidationError("O documento já está aberto para edição.");
  const latest = await prisma.pfDocument.findFirstOrThrow({
    where: { journeyId: j.id, kind: doc.kind },
    orderBy: { version: "desc" },
  });
  if (latest.id !== doc.id || latest.completedAt === null)
    throw new ValidationError("Só a versão mais recente pode ser reaberta.");
  const created = await prisma.pfDocument.create({
    data: {
      journeyId: j.id,
      kind: doc.kind,
      version: doc.version + 1,
      data: asValues(doc.data),
      createdById: actor.userId,
      updatedById: actor.userId,
    },
  });
  await prisma.pfDocumentRevision.create({
    data: {
      documentId: created.id,
      userId: actor.userId,
      summary: `Reaberto a partir da versão ${doc.version}`,
      changes: [],
    },
  });
  return created.version;
}

export type { Row };
export { originKey };
