import Link from "next/link";
import { completeDocAction, reopenDocAction } from "@/app/actions/pf-docs";
import type { getDocument } from "@/server/services/pf-docs";
import { PfDocEditor } from "./pf-doc-editor";
import { ActionForm, SubmitButton } from "./ui/action-form";

type View = Awaited<ReturnType<typeof getDocument>>;
const dt = (d: Date | null | undefined) =>
  d
    ? d.toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";

/** Casca comum dos documentos internos: andamento, versões, conclusão manual e histórico. */
export function PfDocPanel({
  clientId,
  tabKey,
  v,
  canEdit,
}: {
  clientId: string;
  tabKey: string;
  v: View;
  canEdit: boolean;
}) {
  const { doc, template } = v;
  const done = !!doc.completedAt;
  const readOnly = done || !canEdit || !v.isLatest;
  const label =
    template.statuses.find((s) => s.key === doc.status)?.label ?? doc.status;
  return (
    <div className="max-w-4xl space-y-4">
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-brand-900">
              {template.title}
            </h2>
            {template.subtitle && (
              <p className="text-sm text-slate-600">{template.subtitle}</p>
            )}
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm ${done ? "bg-emerald-50 text-emerald-800" : "bg-sky-50 text-sky-800"}`}
          >
            {label} · versão {doc.version}
          </span>
        </div>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Criado em</dt>
            <dd>{dt(doc.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Última alteração</dt>
            <dd>
              {dt(doc.updatedAt)}
              {doc.updatedBy ? ` · ${doc.updatedBy}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Concluído</dt>
            <dd>
              {dt(doc.completedAt)}
              {doc.completedBy ? ` · ${doc.completedBy}` : ""}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-slate-500">
          Campos com conteúdo: {v.progress.filled} de {v.progress.total}.
          Preencher tudo não conclui o documento: a conclusão é uma ação sua.
        </p>
        {v.versions.length > 1 && (
          <p className="mt-2 text-sm">
            Versões:{" "}
            {v.versions.map((x) => (
              <Link
                key={x.id}
                href={`/clientes/${clientId}?aba=${tabKey}&v=${x.version}`}
                className={`mr-2 underline ${x.version === doc.version ? "font-semibold" : ""}`}
              >
                v{x.version}
              </Link>
            ))}
          </p>
        )}
        {canEdit && v.isLatest && (
          <div className="mt-4 flex flex-wrap gap-3">
            {!done ? (
              <ActionForm
                action={completeDocAction.bind(null, clientId, doc.id)}
                confirm="Concluir este documento? Ele ficará preservado e só poderá ser alterado reabrindo uma nova versão."
              >
                <SubmitButton>Concluir documento</SubmitButton>
              </ActionForm>
            ) : (
              <ActionForm
                action={reopenDocAction.bind(null, clientId, doc.id)}
                confirm="Reabrir cria uma nova versão com o mesmo conteúdo. A versão concluída continua preservada."
              >
                <SubmitButton>Reabrir (nova versão)</SubmitButton>
              </ActionForm>
            )}
          </div>
        )}
        {!v.isLatest && (
          <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">
            Você está vendo uma versão anterior, somente leitura.
          </p>
        )}
      </section>

      <PfDocEditor
        key={doc.id}
        clientId={clientId}
        docId={doc.id}
        template={template}
        initial={doc.values}
        readOnly={readOnly}
        refs={v.intake.refs}
        savedAt={doc.updatedAt.toISOString()}
      />

      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          Histórico de alterações
        </summary>
        {v.revisions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Nenhuma alteração registrada ainda.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-hair text-sm">
            {v.revisions.map((r) => (
              <li key={r.id} className="py-2">
                <p className="text-xs text-slate-500">
                  {dt(r.at)} · {r.by ?? "—"}
                </p>
                <p>{r.summary ?? `${r.changes.length} campo(s) alterado(s)`}</p>
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}
