import {
  deletePfMeetingAction,
  savePfMeetingAction,
} from "@/app/actions/pf-journey";
import {
  PF_CORE_MEETINGS,
  PF_MEETING_KIND_LABEL,
  PF_MEETING_STATUSES,
  PF_MEETING_STATUS_LABEL,
  type PfMeetingKind,
  type PfMeetingStatus,
} from "@/domain/pf-journey";
import { cx } from "@/lib/ui";
import { ActionForm, Field, SubmitButton } from "./ui/action-form";
import { br, type PfView } from "./pf-shared";

type Meeting = PfView["meetings"][number];
const TONE: Record<PfMeetingStatus, string> = {
  PREVISTA: "bg-sky-50 text-sky-800",
  REALIZADA: "bg-emerald-50 text-emerald-800",
  REMARCADA: "bg-amber-50 text-amber-800",
  CANCELADA: "bg-slate-100 text-slate-600",
};

function MeetingForm({
  clientId,
  kind,
  m,
  canEdit,
}: {
  clientId: string;
  kind: PfMeetingKind;
  m?: Meeting;
  canEdit: boolean;
}) {
  const f = (name: keyof Meeting) =>
    (m?.[name] as string | null | undefined) ?? "";
  return (
    <ActionForm
      action={savePfMeetingAction.bind(null, clientId)}
      className="grid gap-3 sm:grid-cols-2"
    >
      <input type="hidden" name="kind" value={kind} />
      {m && <input type="hidden" name="id" value={m.id} />}
      <Field label="Situação" name={`status-${m?.id ?? kind}`}>
        <select
          id={`status-${m?.id ?? kind}`}
          name="status"
          className="input"
          defaultValue={m?.status ?? "PREVISTA"}
          disabled={!canEdit}
        >
          {PF_MEETING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PF_MEETING_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Data prevista" name={`plannedOn-${m?.id ?? kind}`}>
        <input
          id={`plannedOn-${m?.id ?? kind}`}
          type="date"
          name="plannedOn"
          className="input"
          defaultValue={f("plannedOn")}
          disabled={!canEdit}
        />
      </Field>
      <Field label="Horário" name={`plannedTime-${m?.id ?? kind}`}>
        <input
          id={`plannedTime-${m?.id ?? kind}`}
          type="time"
          name="plannedTime"
          className="input"
          defaultValue={f("plannedTime")}
          disabled={!canEdit}
        />
      </Field>
      <Field
        label="Data realizada"
        name={`doneOn-${m?.id ?? kind}`}
        hint="Preencha quando a situação for Realizada."
      >
        <input
          id={`doneOn-${m?.id ?? kind}`}
          type="date"
          name="doneOn"
          className="input"
          defaultValue={f("doneOn")}
          disabled={!canEdit}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Link da reunião" name={`link-${m?.id ?? kind}`}>
          <input
            id={`link-${m?.id ?? kind}`}
            name="link"
            className="input"
            defaultValue={f("link")}
            disabled={!canEdit}
          />
        </Field>
      </div>
      {(["agenda", "notes", "decisions", "guidance", "nextSteps"] as const).map(
        (k) => (
          <div key={k} className="sm:col-span-2">
            <Field
              label={
                {
                  agenda: "Pauta",
                  notes: "Anotações",
                  decisions: "Decisões",
                  guidance: "Orientações",
                  nextSteps: "Próximos passos",
                }[k]
              }
              name={`${k}-${m?.id ?? kind}`}
            >
              <textarea
                id={`${k}-${m?.id ?? kind}`}
                name={k}
                rows={k === "notes" ? 4 : 2}
                className="input"
                defaultValue={f(k)}
                disabled={!canEdit}
              />
            </Field>
          </div>
        ),
      )}
      {canEdit && (
        <div className="sm:col-span-2">
          <SubmitButton>Salvar reunião</SubmitButton>
        </div>
      )}
    </ActionForm>
  );
}

/** Aba Reuniões e registros: as três reuniões da jornada e as mensais ou extraordinárias. */
export function PfMeetingsPanel({
  clientId,
  j,
  canEdit,
}: {
  clientId: string;
  j: PfView;
  canEdit: boolean;
}) {
  const extras = j.meetings.filter(
    (m) => !(PF_CORE_MEETINGS as readonly string[]).includes(m.kind),
  );
  return (
    <div className="max-w-4xl space-y-4">
      <p className="text-sm text-slate-600">
        Os 30 dias começam na primeira reunião: a data de início é preenchida
        quando você registra a Reunião 1 e não muda se ela for remarcada.
      </p>
      {PF_CORE_MEETINGS.map((kind) => {
        const m = j.meetings.find((x) => x.kind === kind);
        return (
          <details
            key={kind}
            open={!m || m.status === "PREVISTA"}
            className="rounded-xl border border-hair bg-white"
          >
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span className="text-sm font-semibold text-brand-900">
                {PF_MEETING_KIND_LABEL[kind]}
              </span>
              <span className="flex items-center gap-2 text-xs">
                {m?.status === "REALIZADA" ? (
                  <span className="text-slate-500">{br(m.doneOn)}</span>
                ) : m?.plannedOn ? (
                  <span className="text-slate-500">
                    {br(m.plannedOn)}
                    {m.plannedTime ? ` às ${m.plannedTime}` : ""}
                  </span>
                ) : null}
                <span
                  className={cx(
                    "rounded-full px-2.5 py-0.5",
                    m ? TONE[m.status] : "bg-slate-100 text-slate-600",
                  )}
                >
                  {m ? PF_MEETING_STATUS_LABEL[m.status] : "Não agendada"}
                </span>
              </span>
            </summary>
            <div className="border-t border-hair p-4">
              <MeetingForm
                clientId={clientId}
                kind={kind}
                m={m}
                canEdit={canEdit}
              />
            </div>
          </details>
        );
      })}

      <h3 className="pt-2 text-sm font-semibold">
        Reuniões mensais e extraordinárias
      </h3>
      {extras.length === 0 && (
        <p className="text-sm text-slate-500">Nenhuma ainda.</p>
      )}
      {extras.map((m) => (
        <details key={m.id} className="rounded-xl border border-hair bg-white">
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="text-sm font-semibold text-brand-900">
              {PF_MEETING_KIND_LABEL[m.kind]}
            </span>
            <span className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">
                {br(m.doneOn ?? m.plannedOn)}
              </span>
              <span
                className={cx("rounded-full px-2.5 py-0.5", TONE[m.status])}
              >
                {PF_MEETING_STATUS_LABEL[m.status]}
              </span>
            </span>
          </summary>
          <div className="space-y-3 border-t border-hair p-4">
            <MeetingForm
              clientId={clientId}
              kind={m.kind}
              m={m}
              canEdit={canEdit}
            />
            {canEdit && (
              <ActionForm
                action={deletePfMeetingAction.bind(null, clientId, m.id)}
                confirm="Excluir esta reunião e suas anotações?"
              >
                <SubmitButton className="btn border border-rose-200 bg-white text-rose-700 hover:bg-rose-50">
                  Excluir reunião
                </SubmitButton>
              </ActionForm>
            )}
          </div>
        </details>
      ))}
      {canEdit && (
        <details className="rounded-xl border border-dashed border-hair bg-white">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-brand-700">
            Adicionar reunião mensal ou extraordinária
          </summary>
          <div className="space-y-3 border-t border-hair p-4">
            <ActionForm
              action={savePfMeetingAction.bind(null, clientId)}
              className="grid gap-3 sm:grid-cols-2"
              resetOnSuccess
            >
              <Field label="Tipo" name="kind-new">
                <select
                  id="kind-new"
                  name="kind"
                  className="input"
                  defaultValue="MENSAL"
                >
                  <option value="MENSAL">{PF_MEETING_KIND_LABEL.MENSAL}</option>
                  <option value="EXTRAORDINARIA">
                    {PF_MEETING_KIND_LABEL.EXTRAORDINARIA}
                  </option>
                </select>
              </Field>
              <Field label="Data prevista" name="plannedOn-new">
                <input
                  id="plannedOn-new"
                  type="date"
                  name="plannedOn"
                  className="input"
                />
              </Field>
              <Field label="Horário" name="plannedTime-new">
                <input
                  id="plannedTime-new"
                  type="time"
                  name="plannedTime"
                  className="input"
                />
              </Field>
              <Field label="Pauta" name="agenda-new">
                <input id="agenda-new" name="agenda" className="input" />
              </Field>
              <input type="hidden" name="status" value="PREVISTA" />
              <div className="sm:col-span-2">
                <SubmitButton>Adicionar reunião</SubmitButton>
              </div>
            </ActionForm>
          </div>
        </details>
      )}
    </div>
  );
}
