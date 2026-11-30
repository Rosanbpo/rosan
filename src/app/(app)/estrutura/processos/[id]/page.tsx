import Link from "next/link";
import { notFound } from "next/navigation";
import { InteractiveChecklist } from "@/components/estrutura-checklist";
import { PopDocument } from "@/components/pop-document";
import { Flash, ImplBadge, SectionHeader, ValBadge, fmtDate } from "@/components/estrutura-ui";
import { inlineParts } from "@/domain/pop-markup";
import { KINDS, type Kind } from "@/domain/inventory";
import { requireActor } from "@/server/context";
import { processDetail } from "@/server/services/inventory";

const FREQ: Record<string, string> = { DIARIA: "Diária", SEMANAL: "Semanal", MENSAL: "Mensal", ANUAL: "Anual", UNICA: "Única", TRIMESTRAL: "Trimestral", QUINZENAL: "Quinzenal" };

function Rich({ text }: { text: string }) {
  return <>{inlineParts(text).map((p, i) => (p.bold ? <strong key={i} className="font-semibold">{p.text}</strong> : <span key={i}>{p.text}</span>))}</>;
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="card p-4"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-sm font-medium text-brand-900">{children}</dd></div>;
}

function Section({ title, children, aside, open = true }: { title: string; children: React.ReactNode; aside?: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="card group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-brand-900">{title}</h2>
        <span className="flex items-center gap-3">{aside}<span className="text-xs text-slate-400 group-open:hidden">Abrir</span><span className="hidden text-xs text-slate-400 group-open:inline">Recolher</span></span>
      </summary>
      <div className="border-t border-hair p-5">{children}</div>
    </details>
  );
}

export default async function ProcessoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const actor = await requireActor();
  const d = await processDetail(actor, id);
  if (!d) notFound();
  const { item, proc } = d;
  const external = item.sourceHref?.startsWith("http");
  const callouts = [["Pré-requisitos e regras", d.rules], ["Resultado esperado", d.results], ["Exceções e orientações", d.exceptions]] as const;
  return (
    <>
      <SectionHeader
        title={item.name.replace(/^POP:\s*/, "")}
        description={item.description ?? undefined}
        actions={<>
          {proc && <Link href={`/pops/${proc.id}`} className="btn-secondary btn-sm">Abrir POP completo</Link>}
          {item.sourceHref && !proc && (external ? <a href={item.sourceHref} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">Abrir original ↗</a> : <Link href={item.sourceHref} className="btn-secondary btn-sm">Abrir no módulo</Link>)}
          <Link href={`/estrutura/item/${item.id}`} className="btn-primary btn-sm">Validar e anotar</Link>
        </>}
      />
      <Flash ok={sp.ok} erro={sp.erro} />
      <div className="mb-5 flex flex-wrap gap-2"><ImplBadge v={item.implStatus} /><ValBadge v={item.validation} />{proc && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{proc.status === "PUBLICADO" ? "Publicado" : proc.status === "RASCUNHO" ? "Rascunho" : "Arquivado"}</span>}</div>

      <dl className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Info label="Área">{item.area ?? "—"}</Info>
        <Info label="Responsável">{proc?.responsible || "—"}</Info>
        <Info label="Frequência">{proc && proc.templates.length ? [...new Set(proc.templates.map((t) => FREQ[t.frequency] ?? t.frequency))].join(", ") : "—"}</Info>
        <Info label="Etapas">{d.steps.length || "—"}</Info>
        <Info label="Versão">{proc ? `v${proc.version}` : "—"}</Info>
        <Info label="Última revisão">{proc?.reviewedAt ? fmtDate(proc.reviewedAt).split(",")[0] : "—"}</Info>
      </dl>

      {!proc && (
        <div className="card mb-5 p-5 text-sm text-slate-600">
          Este item não tem um POP estruturado na Central, então não há passo a passo para mostrar aqui. {item.autoPendencies && <span>{item.autoPendencies.split("\n")[0]}</span>} Registre um POP em <Link href="/pops" className="text-brand-700 underline">POPs</Link> ou anote a pendência na validação.
        </div>
      )}

      <div className="space-y-4">
        {proc?.objective && <Section title="Objetivo"><p className="text-sm text-slate-700"><Rich text={proc.objective} /></p></Section>}

        {d.steps.length > 0 && (
          <Section title="Passo a passo" aside={<span className="text-xs text-slate-400">{d.steps.length} etapas</span>}>
            <ol className="space-y-3">
              {d.steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold tabular-nums text-brand-800">{i + 1}</span>
                  <div className="min-w-0 text-sm"><p className="font-medium text-slate-900"><Rich text={s.text} /></p>{s.detail && <p className="mt-0.5 text-slate-500"><Rich text={s.detail} /></p>}</div>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {d.checks.length > 0 && (
          <Section title="Checklist"><InteractiveChecklist storageKey={`estrutura:checklist:${item.id}`} items={d.checks} /></Section>
        )}

        {callouts.filter(([, list]) => list.length > 0).map(([title, list]) => (
          <Section key={title} title={title} open={title === "Resultado esperado"}>
            <ul className="space-y-3 text-sm text-slate-700">{list.map((c, i) => <li key={i}>{c.title && <p className="font-medium text-slate-900"><Rich text={c.title} /></p>}<p><Rich text={c.text} /></p></li>)}</ul>
          </Section>
        ))}

        {(proc?.tools || d.related.length > 0 || (proc && proc.templates.length > 0)) && (
          <Section title="Materiais de apoio">
            <ul className="space-y-2 text-sm">
              {proc?.tools && <li><span className="text-slate-500">Ferramentas: </span>{proc.tools}</li>}
              {proc?.templates.map((t) => <li key={t.id}><span className="text-slate-500">Rotina ligada: </span>{t.name}</li>)}
              {d.related.map((r) => <li key={r.id}><span className="text-slate-500">{KINDS[r.kind as Kind] ?? r.kind}: </span><Link href={`/estrutura/item/${r.id}`} className="text-brand-700 hover:underline">{r.name}</Link></li>)}
            </ul>
          </Section>
        )}

        {d.content && (
          <Section title="Documentação completa" open={false} aside={proc && <Link href={`/pops/${proc.id}`} className="text-xs text-brand-700 hover:underline" >Abrir em página própria</Link>}>
            <PopDocument content={d.content} />
          </Section>
        )}

        <Section title="Histórico de alterações" open={false}>
          {d.history.length === 0 ? <p className="text-sm text-slate-500">Nenhuma alteração registrada para este processo. {proc?.reviewedAt ? `Última revisão: ${fmtDate(proc.reviewedAt)}.` : ""}</p> : (
            <ul className="space-y-2 text-sm">{d.history.map((h) => <li key={h.id}><span className="text-slate-700">{h.summary}</span><span className="block text-xs text-slate-400">{h.actor?.name ?? "Sistema"} · {fmtDate(h.createdAt)}</span></li>)}</ul>
          )}
        </Section>
      </div>
    </>
  );
}
