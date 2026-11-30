import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { ImplBadge, ValBadge } from "@/components/estrutura-ui";
import { deleteItemAction, linkItemAction, reviewItemAction } from "@/app/actions/estrutura";
import { DECISIONS, IMPL_STATUS, KINDS, VALIDATION, type Kind } from "@/domain/inventory";
import { requireActor } from "@/server/context";
import { getInventoryItem, linkCandidates, originalPreview } from "@/server/services/inventory";

type SP = Record<string, string | undefined>;
const fmt = (d: Date | null) => (d ? d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—");

export default async function ItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const actor = await requireActor();
  const data = await getInventoryItem(actor, id);
  if (!data) notFound();
  const { item, related, dupOf } = data;
  const [preview, candidates] = await Promise.all([originalPreview(actor, item), linkCandidates(actor, id)]);
  const linked = new Set(related.map((r) => r.id));
  const external = item.sourceHref?.startsWith("http");
  const save = reviewItemAction.bind(null, id);
  return (
    <>
      <PageHeader title={item.name} description={`${KINDS[item.kind as Kind] ?? item.kind} · ${item.manual ? "Cadastro manual" : item.sourceModule}`} />
      <p className="mb-3 text-sm"><Link href="/estrutura/auditoria" className="text-brand-700 hover:underline">← Voltar para a auditoria</Link></p>
      {sp.ok && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{sp.ok}</p>}
      {sp.erro && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.erro}</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card space-y-3 p-4 lg:col-span-2">
          <div className="flex flex-wrap gap-2"><ImplBadge v={item.implStatus} /><ValBadge v={item.validation} />{item.needsCentralize && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800">Precisa centralizar</span>}</div>
          {item.description && <p className="text-sm text-slate-700">{item.description}</p>}
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500">Categoria</dt><dd>{item.category ?? "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">Área responsável</dt><dd>{item.area ?? "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">Módulo de origem</dt><dd>{item.sourceModule ?? "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">Registro original</dt><dd className="break-all text-xs text-slate-600">{item.sourceType ? `${item.sourceType} · ${item.sourceId}` : "Sem registro original (cadastro manual)"}</dd></div>
            <div><dt className="text-xs text-slate-500">Data do levantamento</dt><dd>{fmt(item.surveyedAt)}</dd></div>
          </dl>
          {item.sourceHref && (external
            ? <a href={item.sourceHref} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm inline-block">Abrir conteúdo original ↗</a>
            : <Link href={item.sourceHref} className="btn-secondary btn-sm inline-block">Abrir no módulo original</Link>)}
          {dupOf && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">Possível duplicidade de <Link className="underline" href={`/estrutura/item/${dupOf.id}`}>{dupOf.name}</Link>. Decida qual manter, sem apagar nenhum.</p>}
          {item.autoPendencies && (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><p className="font-medium">Pendências encontradas no levantamento</p><ul className="mt-1 list-disc pl-5">{item.autoPendencies.split("\n").map((p) => <li key={p}>{p}</li>)}</ul></div>
          )}
          {preview && (
            <details open>
              <summary className="cursor-pointer text-sm font-medium text-brand-900">Conteúdo original (lido agora do módulo de origem)</summary>
              <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border border-hair bg-white p-3 font-sans text-sm text-slate-700">{preview}</pre>
            </details>
          )}
        </section>

        <section className="space-y-4">
          <form action={save} className="card space-y-3 p-4">
            <h2 className="text-sm font-semibold text-brand-900">Validação</h2>
            <div className="grid grid-cols-2 gap-2">
              <button name="validation" value="APROVADO" className="btn-primary btn-sm">✅ Aprovar</button>
              <button name="validation" value="NECESSITA_AJUSTES" className="btn-secondary btn-sm">✏️ Pedir ajustes</button>
              <button name="validation" value="AGUARDANDO_VALIDACAO" className="btn-secondary btn-sm">⏳ Pendente</button>
              <button name="validation" value="REPROVADO" className="btn-secondary btn-sm">⛔ Reprovar</button>
            </div>
            <p className="text-xs text-slate-500">Atual: {VALIDATION[item.validation as keyof typeof VALIDATION]}. Nenhum item é aprovado sozinho.</p>
          </form>
          <form action={save} className="card space-y-3 p-4">
            <input type="hidden" name="form" value="1" />
            <h2 className="text-sm font-semibold text-brand-900">Observações e decisão</h2>
            <label className="block text-xs text-slate-500">Observações<textarea name="notes" rows={3} defaultValue={item.notes ?? ""} className="input mt-1 text-sm" /></label>
            <label className="block text-xs text-slate-500">Pendências<textarea name="pendencies" rows={3} defaultValue={item.pendencies ?? ""} className="input mt-1 text-sm" /></label>
            <label className="block text-xs text-slate-500">Sugestão de melhoria<textarea name="suggestions" rows={3} defaultValue={item.suggestions ?? ""} className="input mt-1 text-sm" /></label>
            <label className="block text-xs text-slate-500">Decisão<select name="decision" defaultValue={item.decision ?? ""} className="input mt-1 text-sm"><option value="">Ainda não decidi</option>{Object.entries(DECISIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            {item.manual && <label className="block text-xs text-slate-500">Situação<select name="implStatus" defaultValue={item.implStatus} className="input mt-1 text-sm">{Object.entries(IMPL_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="needsCentralize" defaultChecked={item.needsCentralize} /> Precisa ser centralizado na Estrutura</label>
            <button type="submit" className="btn-primary btn-sm">Salvar</button>
          </form>
          <div className="card space-y-2 p-4">
            <h2 className="text-sm font-semibold text-brand-900">Relacionado com</h2>
            {related.length === 0 ? <p className="text-xs text-slate-500">Nenhuma relação.</p> : (
              <ul className="space-y-1 text-sm">{related.map((r) => (
                <li key={r.id} className="flex items-center gap-2"><Link href={`/estrutura/item/${r.id}`} className="text-brand-800 hover:underline">{r.name}</Link>
                  <form action={linkItemAction.bind(null, id, false)} className="ml-auto"><input type="hidden" name="toId" value={r.id} /><button className="text-xs text-slate-400 hover:text-red-600">desfazer</button></form></li>
              ))}</ul>
            )}
            <form action={linkItemAction.bind(null, id, true)} className="flex gap-2">
              <select name="toId" className="input min-w-0 flex-1 text-xs">{candidates.filter((c) => !linked.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <button className="btn-secondary btn-sm">Relacionar</button>
            </form>
          </div>
          {item.manual && (
            <form action={deleteItemAction.bind(null, id)}><input type="hidden" name="voltar" value="/estrutura/auditoria" /><button className="text-xs text-slate-400 hover:text-red-600">Remover este item cadastrado à mão</button></form>
          )}
        </section>
      </div>
    </>
  );
}
