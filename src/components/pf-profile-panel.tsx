import { savePfProfileAction } from "@/app/actions/pf-journey";
import { ActionForm, Field, SubmitButton } from "./ui/action-form";
import type { PfView } from "./pf-shared";

const AREAS = [
  [
    "relevantInfo",
    "Informações relevantes para o planejamento",
    "Família, trabalho, momento de vida, o que precisa ser considerado.",
  ],
  [
    "incomeSources",
    "Fontes de renda",
    "Salário, autônomo, benefícios, rendas variáveis.",
  ],
  ["goals", "Objetivos", "O que a cliente quer conquistar e em quanto tempo."],
  [
    "difficulties",
    "Principais dificuldades",
    "Onde ela trava hoje com o dinheiro.",
  ],
  [
    "internalNotes",
    "Observações internas",
    "Só você vê. Não vai para a cliente.",
  ],
] as const;

/** Perfil da cliente. Nome, e-mail e telefone ficam no cadastro (aba Dados e acessos). */
export function PfProfilePanel({
  clientId,
  j,
  client,
  canEdit,
}: {
  clientId: string;
  j: PfView;
  client: { name: string; email: string | null; phone: string | null };
  canEdit: boolean;
}) {
  const p = j.profile;
  return (
    <div className="max-w-4xl space-y-5">
      <section className="card grid gap-3 p-5 sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-500">Nome</p>
          <p className="text-sm font-medium">{client.name}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">E-mail</p>
          <p className="text-sm font-medium">{client.email ?? "—"}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Telefone</p>
          <p className="text-sm font-medium">{client.phone ?? "—"}</p>
        </div>
      </section>
      <ActionForm
        action={savePfProfileAction.bind(null, clientId)}
        className="card grid gap-4 p-5 sm:grid-cols-2"
      >
        <Field label="Profissão" name="profession">
          <input
            id="profession"
            name="profession"
            className="input"
            defaultValue={p?.profession ?? ""}
            disabled={!canEdit}
          />
        </Field>
        <Field label="Cidade" name="city">
          <input
            id="city"
            name="city"
            className="input"
            defaultValue={p?.city ?? ""}
            disabled={!canEdit}
          />
        </Field>
        {AREAS.map(([k, label, hint]) => (
          <div key={k} className="sm:col-span-2">
            <Field label={label} name={k} hint={hint}>
              <textarea
                id={k}
                name={k}
                rows={3}
                className="input"
                defaultValue={p?.[k] ?? ""}
                disabled={!canEdit}
              />
            </Field>
          </div>
        ))}
        {canEdit && (
          <div className="sm:col-span-2">
            <SubmitButton>Salvar perfil</SubmitButton>
          </div>
        )}
      </ActionForm>
    </div>
  );
}
