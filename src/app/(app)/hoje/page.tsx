import type { ComponentType } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = { title: "Hoje" };

type SP = Promise<Record<string, string | string[] | undefined>>;
type View = ComponentType<{ searchParams: SP }>;

// Cada aba carrega só a sua tela: o que não está aberto não consulta o banco.
const VIEWS: Record<string, () => Promise<{ default: unknown }>> = {
  hoje: () => import("./dia-view"),
  foco: () => import("../foco/page"),
  "foco-resumo": () => import("../foco/resumo/page"),
  "resumo-dia": () => import("../resumo-dia/page"),
  resumo: () => import("../resumo/page"),
};

const FOCO_GROUP = [
  { aba: "foco", label: "Foco" },
  { aba: "foco-resumo", label: "Resumo do foco" },
  { aba: "resumo-dia", label: "Resumo do dia" },
  { aba: "resumo", label: "Resumo geral" },
];

const MOVED: Record<string, string> = { pendencias: "pendencias", avulsas: "avulsas" };

export default async function HojeHub({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  // Links antigos (/hoje?aba=pendencias|avulsas) agora abrem a visão correspondente em Tarefas.
  if (typeof sp.aba === "string" && sp.aba in MOVED) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (k !== "aba" && typeof v === "string") q.set(k, v);
    q.set("view", MOVED[sp.aba]!);
    redirect(`/tarefas?${q}`);
  }
  const aba = typeof sp.aba === "string" && sp.aba in VIEWS ? sp.aba : "hoje";
  const View = (await VIEWS[aba]()).default as View;
  const group = FOCO_GROUP.some((g) => g.aba === aba);
  return (
    <>
      {group && (
        <nav aria-label="Foco e resumos" className="mb-4 inline-flex flex-wrap rounded-3xl bg-white p-1">
          {FOCO_GROUP.map((g) => (
            <Link key={g.aba} href={`/hoje?aba=${g.aba}`} aria-current={aba === g.aba ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 text-sm ${aba === g.aba ? "bg-brand-900 text-white" : "text-slate-600 hover:text-brand-900"}`}>
              {g.label}
            </Link>
          ))}
        </nav>
      )}
      <View searchParams={searchParams} />
    </>
  );
}
