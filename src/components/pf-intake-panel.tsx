import { INTAKE_STATUS_LABEL } from "@/domain/pf-intake";
import type { getIntake } from "@/server/services/pf-intake";
import {
  generateIntakeLinkAction,
  markIntakeSentAction,
  revokeIntakeLinkAction,
  saveIntakeEditAction,
} from "@/app/actions/pf-journey";
import { CopyButton } from "./copy-button";
import { ActionForm, Field, SubmitButton } from "./ui/action-form";

type View = Awaited<ReturnType<typeof getIntake>>;
const dt = (d: Date | null | undefined) =>
  d
    ? d.toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";

/** ENTRADA E ONBOARDING: formulário de início da cliente. */
export function PfIntakePanel({
  clientId,
  v,
  linkBase,
  canEdit,
}: {
  clientId: string;
  v: View;
  linkBase: string;
  canEdit: boolean;
}) {
  const f = v.form;
  const active = f && !f.revoked && !f.expired && !f.completedAt;
  const url = f && active ? `${linkBase}/inicio/${f.token}` : null;
  const pending = v.sections.flatMap((s) => s.rows.filter((r) => !r.answered));
  return (
    <div className="max-w-4xl space-y-5">
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-brand-900">
              Formulário de início
            </h2>
            <p className="text-sm text-slate-600">
              Enviado pela cliente por link individual, antes da primeira
              reunião.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">
            {INTAKE_STATUS_LABEL[v.status]}
            {f?.revoked
              ? " (link revogado)"
              : f?.expired
                ? " (link expirado)"
                : ""}
          </span>
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-slate-500">Link gerado</dt>
            <dd>{dt(f?.generatedAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Enviado</dt>
            <dd>{dt(f?.sentAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Última atualização</dt>
            <dd>{dt(f?.lastSavedAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Concluído</dt>
            <dd>{dt(f?.completedAt)}</dd>
          </div>
        </dl>
        {f && (
          <p className="mt-2 text-sm text-slate-600">
            {f.answered} de {f.total} perguntas respondidas
            {f.expiresAt && !f.completedAt
              ? ` · link válido até ${dt(f.expiresAt).slice(0, 8)}`
              : ""}
          </p>
        )}
        {url && (
          <div className="mt-4 space-y-2">
            <input
              readOnly
              value={url}
              className="input w-full text-xs"
              aria-label="Link do formulário"
            />
            <CopyButton text={url} label="Copiar link" />
          </div>
        )}
        {canEdit && (
          <div className="mt-4 flex flex-wrap items-end gap-3">
            {!f?.completedAt && (
              <ActionForm
                action={generateIntakeLinkAction.bind(null, clientId)}
                className="flex items-end gap-2"
              >
                <Field label="Validade (dias)" name="days">
                  <input
                    id="days"
                    name="days"
                    type="number"
                    min={1}
                    max={365}
                    defaultValue={30}
                    className="input w-24"
                  />
                </Field>
                <SubmitButton>
                  {active
                    ? "Gerar novo link"
                    : f
                      ? "Gerar novo link"
                      : "Gerar link"}
                </SubmitButton>
              </ActionForm>
            )}
            {active && (
              <ActionForm action={markIntakeSentAction.bind(null, clientId)}>
                <SubmitButton>
                  {f?.sentAt
                    ? "Reenviado: atualizar data"
                    : "Marcar como enviado"}
                </SubmitButton>
              </ActionForm>
            )}
            {active && (
              <ActionForm
                action={revokeIntakeLinkAction.bind(null, clientId)}
                confirm="Revogar o link? A cliente não conseguirá mais abrir o formulário por ele."
              >
                <SubmitButton>Revogar link</SubmitButton>
              </ActionForm>
            )}
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Um novo link mantém as respostas já salvas e revoga o anterior. O link
          não dá acesso ao painel.
        </p>
      </section>

      {f && (
        <section className="card p-5">
          <h3 className="text-sm font-semibold">Respostas</h3>
          <p className="mt-1 text-xs text-slate-500">
            São informações declaradas pela cliente, não comprovadas. Confirme
            na primeira reunião. A resposta original nunca é alterada: suas
            correções ficam registradas à parte.
          </p>
          {pending.length > 0 && f.answered > 0 && (
            <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">
              {pending.length} pergunta(s) sem resposta: aprofunde na reunião.
            </p>
          )}
          <div className="mt-3 space-y-5">
            {v.sections.map((s) => (
              <div key={s.key}>
                <h4 className="text-sm font-semibold text-brand-900">
                  {s.title}
                </h4>
                <ul className="mt-2 divide-y divide-hair">
                  {s.rows.map((r) => (
                    <li key={r.id} className="py-2 text-sm">
                      <p className="text-slate-500">{r.label}</p>
                      <p
                        className={
                          r.answered
                            ? "text-slate-800"
                            : "italic text-amber-700"
                        }
                      >
                        {r.answered ? r.current : "Não respondida"}
                        {r.edited && (
                          <span className="ml-2 rounded bg-sky-50 px-1.5 text-xs text-sky-800">
                            ajustada pela gestora
                          </span>
                        )}
                      </p>
                      {r.edited && r.answer && (
                        <p className="text-xs text-slate-500">
                          Resposta original: {r.answer}
                        </p>
                      )}
                      {canEdit && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-xs text-brand-700">
                            Corrigir ou complementar
                          </summary>
                          <ActionForm
                            action={saveIntakeEditAction.bind(
                              null,
                              clientId,
                              r.id,
                            )}
                            className="mt-2 grid gap-2 sm:grid-cols-2"
                          >
                            <textarea
                              name="value"
                              rows={2}
                              defaultValue={r.current}
                              className="input"
                              aria-label="Valor atual"
                            />
                            <input
                              name="note"
                              className="input"
                              placeholder="Observação (opcional)"
                              aria-label="Observação"
                            />
                            <div className="sm:col-span-2">
                              <SubmitButton>Salvar</SubmitButton>
                            </div>
                          </ActionForm>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {v.edits.length > 0 && (
        <section className="card p-5">
          <h3 className="text-sm font-semibold">Histórico de correções</h3>
          <ul className="mt-2 divide-y divide-hair text-sm">
            {v.edits.map((e) => (
              <li key={e.id} className="py-2">
                <p className="text-xs text-slate-500">
                  {dt(e.createdAt)} · {e.label}
                </p>
                <p>
                  {e.oldValue || "—"} → <b>{e.newValue || "—"}</b>
                </p>
                {e.note && <p className="text-xs text-slate-500">{e.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
