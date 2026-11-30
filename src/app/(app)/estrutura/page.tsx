import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { HUB_AREAS } from "@/domain/estrutura-hub";
import { can } from "@/domain/permissions";
import { requireActor } from "@/server/context";
import { structureOverview } from "@/server/services/structure";
import { inventorySummary } from "@/server/services/inventory";
import { surveyAction } from "@/app/actions/estrutura";
import { KINDS } from "@/domain/inventory";
import { cx } from "@/lib/ui";

export const metadata = { title: "Estrutura Rosan" };

const TONE: Record<string, string> = {
  rose: "bg-pastel-rose", lav: "bg-pastel-lav", yel: "bg-pastel-yel", sage: "bg-pastel-sage", sky: "bg-pastel-sky", sand: "bg-pastel-sand",
};

type SP = Record<string, string | undefined>;

export default async function EstruturaPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const actor = await requireActor();
  if (!can(actor, "templates.manage")) redirect("/biblioteca");
  const [map, sum] = await Promise.all([structureOverview(actor), inventorySummary(actor)]);

  return (
    <>
      <PageHeader title="Estrutura da Rosan" description="O retrato de tudo o que existe na empresa, pronto para você validar. Nada daqui altera os módulos atuais." />
      {sp.ok && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{sp.ok}</p>}
      {sp.erro && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.erro}</p>}
      <section className="card mb-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-brand-900">Inventário da Central</h2>
            <p className="text-sm text-slate-600">{sum.total === 0 ? "O levantamento ainda não foi feito." : `Último levantamento: ${sum.surveyedAt ? sum.surveyedAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—"}.`} O levantamento só lê a Central: não altera nem apaga nada.</p>
          </div>
          <form action={surveyAction}><input type="hidden" name="voltar" value="/estrutura" /><button className="btn-primary">{sum.total === 0 ? "Fazer levantamento" : "Atualizar levantamento"}</button></form>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {([
            ["Itens encontrados", sum.total, "/estrutura/auditoria"], ["Áreas identificadas", sum.areas, "/estrutura/areas"], ["Processos", sum.processos, "/estrutura/processos?kind=PROCESSO"], ["POPs", sum.pops, "/estrutura/processos?kind=POP"],
            ["Jornadas", sum.jornadas, "/estrutura/jornadas"], ["Documentos e modelos", sum.documentos, "/estrutura/documentos"], ["Implementados", sum.implementados, "/estrutura/auditoria?impl=IMPLEMENTADO"], ["Parciais", sum.parciais, "/estrutura/auditoria?impl=PARCIAL"],
            ["Pendentes", sum.pendentes, "/estrutura/auditoria?impl=PENDENTE"], ["Precisam de revisão", sum.revisao, "/estrutura/auditoria?impl=PRECISA_REVISAO"], ["Aguardando validação", sum.aguardando, "/estrutura/auditoria?validation=AGUARDANDO_VALIDACAO"], ["Aprovados", sum.aprovados, "/estrutura/auditoria?validation=APROVADO"],
            ["Necessitam ajustes", sum.ajustes, "/estrutura/auditoria?validation=NECESSITA_AJUSTES"], ["Reprovados", sum.reprovados, "/estrutura/auditoria?validation=REPROVADO"], ["Duplicidades", sum.duplicados, "/estrutura/auditoria?impl=DUPLICADO"],
          ] as Array<[string, number, string]>).map(([label, n, href]) => (
            <Link key={label} href={href} className="rounded-xl border border-hair bg-white p-3 transition hover:border-brand-300"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold text-brand-900">{n}</p></Link>
          ))}
        </div>
        {sum.total > 0 && <p className="mt-3 text-xs text-slate-500">Por tipo: {Object.entries(sum.byKind).filter(([, n]) => n > 0).map(([k, n]) => `${KINDS[k as keyof typeof KINDS]} ${n}`).join(" · ")}</p>}
      </section>
      <h2 className="mb-3 text-base font-semibold text-brand-900">Áreas e o que um BPO precisa ter</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {HUB_AREAS.map((h) => {
          const parts = map.filter((a) => h.mapIds.includes(a.id));
          const its = parts.flatMap((a) => a.items);
          const done = its.filter((i) => i.status === "VALIDADO").length;
          const p = its.length ? Math.round((done / its.length) * 100) : 0;
          const todo = its.filter((i) => i.status !== "VALIDADO").slice(0, 4);
          return (
            <section key={h.id} className="card overflow-hidden">
              <div className={cx("flex items-start gap-3 p-4", TONE[h.tone])}>
                <span className="text-2xl" aria-hidden>{h.emoji}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-brand-900">{h.title}</h2>
                  <p className="mt-0.5 text-sm text-slate-600">{h.desc}</p>
                </div>
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500"><span>{done} de {its.length} validados</span><span>{p}%</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${p}%` }} /></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {h.links.map((l) => <Link key={l.href + l.label} href={l.href} className="rounded-full border border-hair bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-brand-300">{l.label}</Link>)}
                </div>
                {todo.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-500">Próximos a revisar</p>
                    <ul className="mt-1 space-y-0.5 text-sm text-slate-700">
                      {todo.map((i) => <li key={i.key} className="truncate">{i.status === "AJUSTAR" ? "✏️" : "⏳"} {i.title}</li>)}
                    </ul>
                  </div>
                )}
                <Link href={`/biblioteca?secao=visao#${parts[0]?.id ?? ""}`} className="btn-secondary btn-sm inline-block">Ver todos os itens, validar e acrescentar</Link>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
