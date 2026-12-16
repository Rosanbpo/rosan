import type { ComponentType } from "react";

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

export default async function GestaoHub({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const aba = typeof sp.aba === "string" && sp.aba in VIEWS ? sp.aba : "visao";
  const View = (await VIEWS[aba]()).default as View;
  return <View searchParams={searchParams} />;
}
