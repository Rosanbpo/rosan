import {
  deletePfActionAction,
  savePfActionAction,
} from "@/app/actions/pf-journey";
import {
  PF_ACTION_STATUSES,
  PF_ACTION_STATUS_LABEL,
  type PfActionStatus,
} from "@/domain/pf-journey";
import { cx } from "@/lib/ui";
import { ActionForm, Field, SubmitButton } from "./ui/action-form";
import { br, type PfView } from "./pf-shared";

const TONE: Record<PfActionStatus, string> = {
  PENDENTE: "bg-amber-50 text-amber-800",
  EM_ANDAMENTO: "bg-sky-50 text-sky-800",
  CONCLUIDA: "bg-emerald-50 text-emerald-800",
  CANCELADA: "bg-slate-100 text-slate-600",
};

function ActionFields({
  a,
  prefix,
}: {
  a?: PfView["actions"][number];
  prefix: string;
}) {
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="sm:col-span-2">
        <Field label="Descrição" name={`${prefix}-d`}>
          <input
            id={`${prefix}-d`}
            name="description"
            className="input"
            defaultValue={a?.description ?? ""}
            required
          />
        </Field>
      </div>
      <Field
        label="Responsável"
        name={`${prefix}-r`}
        hint="Ex.: Cliente ou Consultora."
      >
        <input
          id={`${prefix}-r`}
          name="responsible"
          className="input"
          defaultValue={a?.responsible ?? ""}
        />
      </Field>
      <Field label="Prazo" name={`${prefix}-p`}>
        <input
          id={`${prefix}-p`}
          type="date"
          name="dueOn"
          className="input"
          defaultValue={a?.dueOn ?? ""}
        />
      </Field>
      <Field label="Situação" name={`${prefix}-s`}>
        <select
          id={`${prefix}-s`}
          name="status"
          className="input"
          defaultValue={a?.status ?? "PENDENTE"}
        >
          {PF_ACTION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PF_ACTION_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Observações" name={`${prefix}-o`}>
        <input
          id={`${prefix}-o`}
          name="notes"
          className="input"
          defaultValue={a?.notes ?? ""}
        />
      </Field>
    </>
  );
}

/** Plano de ação definido com a cliente durante a consultoria. */
export function PfActionsPanel({
  clientId,
  j,
  canEdit,
  today,
}: {
  clientId: string;
  j: PfView;
  canEdit: boolean;
  today: string;
}) {
  return (
    <div className="max-w-4xl space-y-4">
      {j.actions.length === 0 && (
        <p className="card p-5 text-sm text-slate-600">
          Nenhuma ação ainda. Cadastre aqui o que ficou combinado com a cliente.
        </p>
      )}
      {j.actions.map((a) => {
        const late =
          (a.status === "PENDENTE" || a.status === "EM_ANDAMENTO") &&
          a.dueOn &&
          a.dueOn < today;
        return (
          <details
            key={a.id}
            className="rounded-xl border border-hair bg-white"
          >
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span
                className={cx(
                  "text-sm font-medium",
                  a.status === "CONCLUIDA" && "text-slate-400 line-through",
                )}
              >
                {a.description}
              </span>
              <span className="flex items-center gap-2 text-xs">
                {a.responsible && (
                  <span className="text-slate-500">{a.responsible}</span>
                )}
                {a.dueOn && (
                  <span
                    className={
                      late ? "font-semibold text-rose-700" : "text-slate-500"
                    }
                  >
                    {late ? "atrasada · " : ""}
                    {br(a.dueOn)}
                  </span>
                )}
                <span
                  className={cx("rounded-full px-2.5 py-0.5", TONE[a.status])}
                >
                  {PF_ACTION_STATUS_LABEL[a.status]}
                </span>
              </span>
            </summary>
            <div className="space-y-3 border-t border-hair p-4">
              <ActionForm
                action={savePfActionAction.bind(null, clientId)}
                className="grid gap-3 sm:grid-cols-2"
              >
                <ActionFields a={a} prefix={a.id} />
                {a.doneOn && (
                  <p className="text-xs text-slate-500 sm:col-span-2">
                    Concluída em {br(a.doneOn)}
                  </p>
                )}
                {canEdit && (
                  <div className="sm:col-span-2">
                    <SubmitButton>Salvar ação</SubmitButton>
                  </div>
                )}
              </ActionForm>
              {canEdit && (
                <ActionForm
                  action={deletePfActionAction.bind(null, clientId, a.id)}
                  confirm="Excluir esta ação?"
                >
                  <SubmitButton className="btn border border-rose-200 bg-white text-rose-700 hover:bg-rose-50">
                    Excluir ação
                  </SubmitButton>
                </ActionForm>
              )}
            </div>
          </details>
        );
      })}
      {canEdit && (
        <ActionForm
          action={savePfActionAction.bind(null, clientId)}
          className="card grid gap-3 p-5 sm:grid-cols-2"
          resetOnSuccess
        >
          <h3 className="text-sm font-semibold sm:col-span-2">Nova ação</h3>
          <ActionFields prefix="new" />
          <div className="sm:col-span-2">
            <SubmitButton>Adicionar ação</SubmitButton>
          </div>
        </ActionForm>
      )}
    </div>
  );
}
