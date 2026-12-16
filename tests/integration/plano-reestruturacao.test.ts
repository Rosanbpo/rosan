import { beforeEach, describe, expect, it } from "vitest";
import { addDays, instantToLocalDate, weekday } from "@/domain/dates";
import { RESTRUCTURE_STEPS } from "@/domain/restructure-plan";
import { ValidationError } from "@/domain/permissions";
import { prisma } from "@/server/db";
import { createRestructureProject } from "@/server/services/projects";
import { resetDb, setupOrg } from "./helpers";

beforeEach(resetDb);

describe("projeto de reestruturação", () => {
  it("cria o projeto interno com uma tarefa por entrega, em dias úteis, e não duplica", async () => {
    const s = await setupOrg();
    const start = instantToLocalDate(new Date(), "America/Sao_Paulo");
    const p = await createRestructureProject(s.admin, { startDate: start, endDate: addDays(start, 15), ownerId: s.admin.userId });
    const tasks = await prisma.task.findMany({ where: { projectId: p.id } });
    expect(p.clientId).toBeNull();
    expect(tasks).toHaveLength(RESTRUCTURE_STEPS.length);
    expect(tasks.every((t) => t.clientId === null && t.assigneeId === s.admin.userId)).toBe(true);
    expect(tasks.every((t) => ![0, 6].includes(weekday(instantToLocalDate(t.dueAt, "America/Sao_Paulo"))))).toBe(true);
    const latest = tasks.map((t) => instantToLocalDate(t.dueAt, "America/Sao_Paulo")).sort().at(-1)!;
    expect(latest <= addDays(start, 17)).toBe(true);
    await expect(createRestructureProject(s.admin, { startDate: start })).rejects.toBeInstanceOf(ValidationError);
  });
});
