import { instantToLocalDate } from "@/domain/dates";
import { APP_TIMEZONE } from "../config";
import { currentStage, DEFAULT_JOURNEY, journeyProgress, JOURNEY_STATUS, JOURNEY_STATUSES, type JourneyStatus } from "@/domain/client-journey";
import { assertCan, NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { assertPortalClient, type PortalSession } from "./portal-auth";

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

async function manage(actor: Actor, clientId: string) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
}
async function ownStage(actor: Actor, id: string) {
  const s = await prisma.clientJourneyStage.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!s) throw new NotFoundError("Etapa não encontrada.");
  await manage(actor, s.clientId);
  return s;
}

export async function listJourney(actor: Actor, clientId: string) {
  await manage(actor, clientId);
  return prisma.clientJourneyStage.findMany({ where: { clientId, organizationId: actor.organizationId }, orderBy: { position: "asc" } });
}

/** Cria o modelo padrão, só se o cliente ainda não tem etapas. Ação explícita da equipe. */
export async function applyDefaultJourney(actor: Actor, clientId: string) {
  await manage(actor, clientId);
  const has = await prisma.clientJourneyStage.count({ where: { clientId, organizationId: actor.organizationId } });
  if (has > 0) throw new ValidationError("Este cliente já tem uma jornada. Edite as etapas existentes.");
  await prisma.clientJourneyStage.createMany({ data: DEFAULT_JOURNEY.map((d, i) => ({ organizationId: actor.organizationId, clientId, position: i, name: d.name, description: d.description, status: i === 0 ? "EM_ANDAMENTO" : "PROXIMA" })) });
}

export async function addStage(actor: Actor, clientId: string, raw: Record<string, unknown>) {
  await manage(actor, clientId);
  const name = clean(raw.name, 120);
  if (name.length < 2) throw new ValidationError("Informe o nome da etapa.");
  const last = await prisma.clientJourneyStage.findFirst({ where: { clientId }, orderBy: { position: "desc" }, select: { position: true } });
  return prisma.clientJourneyStage.create({ data: { organizationId: actor.organizationId, clientId, position: (last?.position ?? -1) + 1, name, description: clean(raw.description, 600) || null } });
}

export async function updateStage(actor: Actor, id: string, raw: Record<string, unknown>) {
  const s = await ownStage(actor, id);
  const name = clean(raw.name, 120);
  if (name.length < 2) throw new ValidationError("Informe o nome da etapa.");
  const status = clean(raw.status, 30) as JourneyStatus;
  if (!JOURNEY_STATUSES.includes(status)) throw new ValidationError("Situação inválida.");
  const completedAt = status === "CONCLUIDA" ? (s.completedAt ?? new Date()) : null;
  return prisma.clientJourneyStage.update({
    where: { id },
    data: { name, description: clean(raw.description, 600) || null, status, completedAt, ownerName: clean(raw.ownerName, 120) || null, clientAction: clean(raw.clientAction, 400) || null, visible: raw.visible === "on" || raw.visible === true || raw.visible === "true" },
  });
}

export async function moveStage(actor: Actor, id: string, dir: "up" | "down") {
  const s = await ownStage(actor, id);
  const all = await prisma.clientJourneyStage.findMany({ where: { clientId: s.clientId }, orderBy: { position: "asc" }, select: { id: true } });
  const i = all.findIndex((x) => x.id === id), j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= all.length) return;
  const order = all.map((x) => x.id);
  [order[i], order[j]] = [order[j]!, order[i]!];
  await prisma.$transaction(order.map((sid, pos) => prisma.clientJourneyStage.update({ where: { id: sid }, data: { position: pos } })));
}

export async function deleteStage(actor: Actor, id: string) {
  await ownStage(actor, id);
  await prisma.clientJourneyStage.delete({ where: { id } });
}

/** O que o cliente vê: só etapas marcadas como visíveis, sem nenhum campo interno. */
export async function portalJourney(session: PortalSession, clientId: string) {
  assertPortalClient(session, clientId);
  const rows = await prisma.clientJourneyStage.findMany({ where: { organizationId: session.user.organizationId, clientId, visible: true }, orderBy: { position: "asc" } });
  const stages = rows.map((s) => ({ id: s.id, name: s.name, description: s.description, status: s.status as JourneyStatus, statusLabel: JOURNEY_STATUS[s.status as JourneyStatus] ?? s.status, completedOn: s.completedAt ? instantToLocalDate(s.completedAt, APP_TIMEZONE) : null, owner: s.ownerName, clientAction: s.status === "AGUARDANDO_CLIENTE" || s.clientAction ? s.clientAction : null }));
  return { stages, current: currentStage(stages), progress: journeyProgress(stages) };
}
