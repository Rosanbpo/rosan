import { z } from "zod";
import { DEFAULT_MINIMUM_WAGE, DEFAULT_TIMES, TIME_FIELDS, TARGET_MARGIN, type PricingAssumptions, type TimeTable } from "@/domain/consultive-pricing";
import { assertCan, ValidationError, type Actor } from "@/domain/permissions";
import { prisma } from "../db";

const num = (min: number, max: number) => z.preprocess((v) => (typeof v === "string" ? Number(v.replace(",", ".")) : v), z.number().finite().min(min).max(max));

export const settingsSchema = z.object({
  minimumWage: num(1, 100_000),
  hourCost: z.preprocess((v) => (v === "" || v === null || v === undefined ? null : typeof v === "string" ? Number(v.replace(",", ".")) : v), z.number().min(0).max(100_000).nullable()),
  overheadPct: num(0, 500),
  marginTarget: num(0, 95),
  taxPct: num(0, 60),
  systemCost: num(0, 100_000),
});

export interface PricingConfig {
  minimumWage: number;
  hourCost: number | null;
  overheadPct: number;
  marginTarget: number;
  taxPct: number;
  systemCost: number;
  times: TimeTable;
  saved: boolean;
}

export async function getPricingConfig(actor: Actor): Promise<PricingConfig> {
  assertCan(actor, "pricing.manage");
  const [row, org] = await Promise.all([
    prisma.pricingSettings.findUnique({ where: { organizationId: actor.organizationId } }),
    prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { hourCost: true } }),
  ]);
  const saved = (row?.times ?? {}) as Partial<TimeTable>;
  return {
    minimumWage: row ? Number(row.minimumWage) : DEFAULT_MINIMUM_WAGE,
    hourCost: row?.hourCost != null ? Number(row.hourCost) : org.hourCost === null ? null : Number(org.hourCost),
    overheadPct: row ? Number(row.overheadPct) : 15,
    marginTarget: row ? Number(row.marginTarget) : TARGET_MARGIN * 100,
    taxPct: row ? Number(row.taxPct) : 6,
    systemCost: row ? Number(row.systemCost) : 0,
    times: { ...DEFAULT_TIMES, ...saved },
    saved: !!row,
  };
}

export function toAssumptions(c: PricingConfig): PricingAssumptions {
  return { minimumWage: c.minimumWage, hourCost: c.hourCost, overheadPct: c.overheadPct, taxPct: c.taxPct, times: c.times, targetMargin: c.marginTarget / 100 };
}

export async function savePricingConfig(actor: Actor, raw: Record<string, unknown>) {
  assertCan(actor, "pricing.manage");
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) throw new ValidationError("Confira os valores: use números, sem letras.");
  const times: Partial<TimeTable> = {};
  for (const f of TIME_FIELDS) {
    const v = Number(String(raw[`t_${f.key}`] ?? "").replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || v > 100_000) throw new ValidationError(`Confira o tempo de “${f.label}”.`);
    times[f.key] = v;
  }
  const data = { ...parsed.data, times: times as object };
  await prisma.pricingSettings.upsert({ where: { organizationId: actor.organizationId }, create: { organizationId: actor.organizationId, ...data }, update: data });
}

export async function resetPricingTimes(actor: Actor) {
  assertCan(actor, "pricing.manage");
  await prisma.pricingSettings.updateMany({ where: { organizationId: actor.organizationId }, data: { times: {} } });
}
