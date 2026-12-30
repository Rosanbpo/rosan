import type { ComponentType } from "react";
import Link from "next/link";
import { can } from "@/domain/permissions";
import { requireActor } from "@/server/context";

export const metadata = { title: "Gestão" };

type SP = Promise<Record<string, string | string[] | undefined>>;
type View = ComponentType<{ searchParams: SP }>;

// Uma página só para os painéis do gestor. Cada aba carrega apenas a sua tela.
const VIEWS: Record<string, () => Promise<{ default: unknown }>> = {
  visao: () => import("../executivo/page"),
  operacao: () => import("../painel/page"),
  equipe: () => import("../equipe/page"),
  rentabilidade: () => import("../carteira/page"),
  metas: () => import("../metas/page"),
  simulador: () => import("../simulador/page"),
  saidas: () => import("../churn/page"),
  relatorios: () => import("../relatorios/page"),
  clientes: () => import("../central/page"),
};

// Telas parecidas ficam sob uma aba só, com atalhos entre elas.
const GROUPS: { label: string; abas: { aba: string; label: string; fin?: boolean }[] }[] = [
  { label: "Operação", abas: [{ aba: "operacao", label: "Tarefas e prazos" }, { aba: "clientes", label: "Saúde dos clientes" }] },
  { label: "Financeiro", abas: [{ aba: "rentabilidade", label: "Rentabilidade", fin: true }, { aba: "simulador", label: "Simulador" }, { aba: "saidas", label: "Saídas de clientes" }] },
  { label: "Metas e relatórios", abas: [{ aba: "metas", label: "Metas" }, { aba: "relatorios", label: "Relatórios" }] },
];

export default async function GestaoHub({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const aba = typeof sp.aba === "string" && sp.aba in VIEWS ? sp.aba : "visao";
  const View = (await VIEWS[aba]()).default as View;
  const actor = await requireActor();
  const group = GROUPS.find((g) => g.abas.some((a) => a.aba === aba));
  const items = group?.abas.filter((a) => !a.fin || can(actor, "finance.view")) ?? [];
  return (
    <>
      {group && items.length > 1 && (
        <nav aria-label={group.label} className="mb-4 inline-flex flex-wrap rounded-3xl bg-white p-1">
          {items.map((a) => (
            <Link key={a.aba} href={`/gestao?aba=${a.aba}`} aria-current={aba === a.aba ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 text-sm ${aba === a.aba ? "bg-brand-900 text-white" : "text-slate-600 hover:text-brand-900"}`}>
              {a.label}
            </Link>
          ))}
        </nav>
      )}
      <View searchParams={searchParams} />
    </>
  );
}
