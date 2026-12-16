import type { ComponentType } from "react";

export const metadata = { title: "Hoje" };

type SP = Promise<Record<string, string | string[] | undefined>>;
type View = ComponentType<{ searchParams: SP }>;

// Cada aba carrega só a sua tela: o que não está aberto não consulta o banco.
const VIEWS: Record<string, () => Promise<{ default: unknown }>> = {
  hoje: () => import("./dia-view"),
  pendencias: () => import("../pendencias/page"),
  avulsas: () => import("../avulsas/page"),
  foco: () => import("../foco/page"),
  "foco-resumo": () => import("../foco/resumo/page"),
  "resumo-dia": () => import("../resumo-dia/page"),
  resumo: () => import("../resumo/page"),
};

export default async function HojeHub({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const aba = typeof sp.aba === "string" && sp.aba in VIEWS ? sp.aba : "hoje";
  const View = (await VIEWS[aba]()).default as View;
  return <View searchParams={searchParams} />;
}
