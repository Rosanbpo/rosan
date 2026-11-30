import { DEFAULT_QUESTIONS, QUESTION_CATEGORIES, REQUEST_KIND, type RequestKind } from "@/domain/client-requests";
import { NotFoundError, ValidationError, assertCan, type Actor } from "@/domain/permissions";
import { prisma } from "../db";

/**
 * Biblioteca de perguntas padrão da empresa. As solicitações COPIAM a pergunta ao serem criadas,
 * então editar ou excluir aqui nunca altera solicitações já feitas.
 */

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

async function ensureDefaults(organizationId: string) {
  if ((await prisma.standardQuestion.count({ where: { organizationId } })) > 0) return;
  const ids = new Map<string, string>();
  let order = 0;
  for (const q of DEFAULT_QUESTIONS) {
    const row = await prisma.standardQuestion.create({
      data: { organizationId, category: q.category, label: q.label, type: q.type, kinds: q.kinds, docOnYes: q.docOnYes ?? false, docLabel: q.docLabel ?? null, parentId: q.parent ? ids.get(q.parent) ?? null : null, sortOrder: order++ },
    });
    ids.set(q.key, row.id);
  }
}

export async function listLibrary(actor: Actor) {
  assertCan(actor, "clients.manage");
  await ensureDefaults(actor.organizationId);
  return prisma.standardQuestion.findMany({ where: { organizationId: actor.organizationId, active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
}

function parse(raw: Record<string, unknown>) {
  const label = clean(raw.label, 300);
  if (label.length < 3) throw new ValidationError("Escreva a pergunta.");
  const category = clean(raw.category, 60) || "Outras informações";
  if (!(QUESTION_CATEGORIES as readonly string[]).includes(category)) throw new ValidationError("Categoria inválida.");
  const type = clean(raw.type, 10) || "TEXT";
  if (type !== "TEXT" && type !== "YES_NO") throw new ValidationError("Tipo de pergunta inválido.");
  const kinds = (Array.isArray(raw.kinds) ? raw.kinds : []).map(String).filter((k) => k in REQUEST_KIND) as RequestKind[];
  const docOnYes = type === "YES_NO" && (raw.docOnYes === true || raw.docOnYes === "on");
  return { label, category, type, kinds, docOnYes, docLabel: docOnYes ? clean(raw.docLabel, 80) || "Documento" : null };
}

export async function createStandardQuestion(actor: Actor, raw: Record<string, unknown>) {
  assertCan(actor, "clients.manage");
  await ensureDefaults(actor.organizationId);
  const d = parse(raw);
  const dup = await prisma.standardQuestion.findFirst({ where: { organizationId: actor.organizationId, active: true, label: { equals: d.label, mode: "insensitive" } } });
  if (dup) throw new ValidationError("Essa pergunta já está na biblioteca.");
  let parentId: string | null = null;
  if (raw.parentId) {
    const p = await prisma.standardQuestion.findFirst({ where: { id: String(raw.parentId), organizationId: actor.organizationId, type: "YES_NO" } });
    if (!p) throw new ValidationError("A pergunta-mãe precisa ser uma pergunta de sim ou não.");
    parentId = p.id;
  }
  const last = await prisma.standardQuestion.aggregate({ where: { organizationId: actor.organizationId }, _max: { sortOrder: true } });
  return prisma.standardQuestion.create({ data: { organizationId: actor.organizationId, ...d, parentId, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
}

async function own(actor: Actor, id: string) {
  assertCan(actor, "clients.manage");
  const q = await prisma.standardQuestion.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!q) throw new NotFoundError("Pergunta não encontrada.");
  return q;
}

export async function updateStandardQuestion(actor: Actor, id: string, raw: Record<string, unknown>) {
  await own(actor, id);
  const d = parse(raw);
  return prisma.standardQuestion.update({ where: { id }, data: d });
}

/** Exclui da biblioteca. As solicitações já criadas guardam a própria cópia da pergunta. */
export async function deleteStandardQuestion(actor: Actor, id: string) {
  await own(actor, id);
  await prisma.standardQuestion.delete({ where: { id } });
}

/** Troca a posição com a vizinha dentro da lista inteira (a tela agrupa por categoria). */
export async function moveStandardQuestion(actor: Actor, id: string, dir: "UP" | "DOWN") {
  const q = await own(actor, id);
  const list = await prisma.standardQuestion.findMany({ where: { organizationId: actor.organizationId, category: q.category }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const i = list.findIndex((x) => x.id === id);
  const j = dir === "UP" ? i - 1 : i + 1;
  if (j < 0 || j >= list.length) return;
  const a = list[i]!, b = list[j]!;
  await prisma.$transaction([
    prisma.standardQuestion.update({ where: { id: a.id }, data: { sortOrder: b.sortOrder === a.sortOrder ? a.sortOrder + (dir === "UP" ? -1 : 1) : b.sortOrder } }),
    prisma.standardQuestion.update({ where: { id: b.id }, data: { sortOrder: a.sortOrder } }),
  ]);
}
