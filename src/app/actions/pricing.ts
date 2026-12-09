"use server";

import type { ActionState } from "@/lib/action-state";
import { formObject, runAction } from "@/server/action-utils";
import * as pricing from "@/server/services/pricing";
import * as settings from "@/server/services/pricing-settings";

export async function savePricingAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(
    async (actor) => {
      const { payload } = formObject(fd, { json: ["payload"] });
      await pricing.savePricing(actor, payload);
      return "Precificação salva.";
    },
    { revalidate: ["/precificacao"] },
  );
}

export async function applyHourCostAction(_: ActionState, _fd: FormData): Promise<ActionState> {
  return runAction(
    async (actor) => {
      await pricing.applyHourCost(actor);
      return "Custo da hora atualizado na rentabilidade.";
    },
    { revalidate: ["/precificacao", "/carteira"] },
  );
}

export async function savePricingConfigAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(
    async (actor) => {
      await settings.savePricingConfig(actor, Object.fromEntries(fd.entries()));
      return "Custos e tempos salvos.";
    },
    { revalidate: ["/precificacao", "/precificacao/configuracoes"] },
  );
}

export async function resetPricingTimesAction(_: ActionState, _fd: FormData): Promise<ActionState> {
  return runAction(
    async (actor) => {
      await settings.resetPricingTimes(actor);
      return "Tempos voltaram ao padrão.";
    },
    { revalidate: ["/precificacao", "/precificacao/configuracoes"] },
  );
}
