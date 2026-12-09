import Link from "next/link";
import { headers } from "next/headers";
import { FileText, Pencil } from "lucide-react";
import { LEAD_ACTIVITY_KINDS, LEAD_ACTIVITY_LABEL, LEAD_STAGES, LEAD_STAGE_LABEL, type LeadStage } from "@/domain/enums";
import { dbDateToLocalDate } from "@/domain/dates";
import { can } from "@/domain/permissions";
import { Card, PageHeader } from "@/components/ui/layout";
import { ActionForm, Field, SubmitButton } from "@/components/ui/action-form";
import { ConfirmAction } from "@/components/confirm-action";
import { DIAGNOSIS_SECTIONS, displayAnswer, type Answers } from "@/domain/diagnosis-form";
import { CopyButton } from "@/components/copy-button";
import { createLeadDiagnosisLinkAction, revokeLeadDiagnosisLinkAction } from "@/app/actions/diagnosis";
import { addLeadActivityAction, changeLeadStageAction, convertLeadAction } from "@/app/actions/crm";
import { fmtDateTime, fmtLocalDate, fmtMoney } from "@/lib/format";
import { requirePermission } from "@/server/context";
import { orNotFound } from "@/server/page-utils";
import { getLead } from "@/server/services/leads";
import { JourneyPanel } from "@/components/journey-panel";
import { instantToLocalDate } from "@/domain/dates";
import { APP_TIMEZONE } from "@/server/config";
import { journeyForLead } from "@/server/services/journey";
import { assignableUsers } from "@/server/services/tasks";
import { proposalsOfLead } from "@/server/services/proposals";
import { PROPOSAL_STATUS_LABEL, type ProposalStatus } from "@/domain/proposal";

export const metadata = { title: "Lead" };

export default async function LeadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requirePermission("crm.manage");
  const { id } = await params;
  const sp = await searchParams;
  const lead = await orNotFound(getLead(actor, id));
  const todayStr = instantToLocalDate(new Date(), APP_TIMEZONE);
  const [journey, people] = await Promise.all([journeyForLead(actor, id, todayStr), assignableUsers(actor)]);
  const proposals = await proposalsOfLead(actor, id);
  const stage = lead.stage as LeadStage;
  const h = await headers();
  const diagLink = lead.mappingToken ? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? ""}/diagnostico/${lead.mappingToken}` : null;
  const mapping = lead.mappingAnswers && typeof lead.mappingAnswers === "object" ? (lead.mappingAnswers as Answers) : null;
  const canConvert = can(actor, "clients.manage") && !lead.convertedClientId;

  return (
    <>
      <PageHeader
        breadcrumb={{ href: "/crm", label: "CRM comercial" }}
        title={lead.companyName}
        description={`${LEAD_STAGE_LABEL[stage]}${lead.source ? ` · origem: ${lead.source}` : ""}`}
        actions={
          <>
            <Link href={`/precificacao?empresa=${encodeURIComponent(lead.companyName)}`} className="btn-secondary">🧭 Precificar</Link>
            <Link href={`/propostas/nova?leadId=${id}`} className="btn-secondary">
              <FileText aria-hidden className="h-4 w-4" /> Gerar proposta
            </Link>
            <Link href={`/crm/${id}/editar`} className="btn-secondary">
              <Pencil aria-hidden className="h-4 w-4" /> Editar
            </Link>
            {canConvert && stage !== "PERDIDO" && (
              <ConfirmAction
                action={convertLeadAction.bind(null, id)}
                label="Converter em cliente"
                className="btn-primary"
                confirm="Criar um cliente em implantação a partir deste lead? Os dados de contato e a mensalidade serão copiados."
              />
            )}
          </>
        }
      />

      {lead.convertedClient && (
        <p role="status" className="mb-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Convertido em cliente:{" "}
          <Link className="font-medium underline" href={`/clientes/${lead.convertedClient.id}`}>
            {lead.convertedClient.tradeName}
          </Link>
          .
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Etapa do funil">
            <ActionForm action={changeLeadStageAction.bind(null, id)} className="grid gap-3 sm:grid-cols-[14rem_1fr_auto] sm:items-start">
              <Field label="Mover para" name="stage">
                <select id="stage" name="stage" className="input" defaultValue={stage} disabled={!!lead.convertedClientId}>
                  {LEAD_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {LEAD_STAGE_LABEL[s]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Motivo (obrigatório se perdido)" name="lostReason">
                <input id="lostReason" name="lostReason" className="input" defaultValue={lead.lostReason ?? ""} placeholder="Preço, escolheu outro BPO, sem retorno…" />
              </Field>
              <div className="sm:pt-6">
                <SubmitButton>Atualizar</SubmitButton>
              </div>
            </ActionForm>
          </Card>

          <Card title="Histórico de contato">
            <ActionForm action={addLeadActivityAction.bind(null, id)} resetOnSuccess className="mb-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-start">
              <Field label="Tipo" name="kind">
                <select id="kind" name="kind" className="input">
                  {LEAD_ACTIVITY_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {LEAD_ACTIVITY_LABEL[k]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Registro" name="body">
                <input id="body" name="body" required className="input" placeholder="O que foi conversado?" />
              </Field>
              <div className="sm:pt-6">
                <SubmitButton>Registrar</SubmitButton>
              </div>
            </ActionForm>
            {lead.activities.length ? (
              <ul className="space-y-3">
                {lead.activities.map((a) => (
                  <li key={a.id} className="rounded-md bg-slate-50 p-3 text-sm">
                    <p className="text-xs text-slate-500">
                      {LEAD_ACTIVITY_LABEL[a.kind as keyof typeof LEAD_ACTIVITY_LABEL] ?? a.kind} · {a.author.name} · {fmtDateTime(a.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-800">{a.body}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Nenhum registro ainda.</p>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Negócio">
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Mensalidade esperada</dt>
                <dd className="font-medium">{fmtMoney(lead.expectedFee === null ? null : Number(lead.expectedFee))}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Serviços de interesse</dt>
                <dd>{lead.servicesInterest.length ? lead.servicesInterest.join(", ") : "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Próxima ação</dt>
                <dd>
                  {lead.nextAction ?? "—"}
                  {lead.nextActionAt && ` · ${fmtLocalDate(dbDateToLocalDate(lead.nextActionAt))}`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Responsável</dt>
                <dd>{lead.owner?.name ?? "—"}</dd>
              </div>
              {lead.lostReason && (
                <div>
                  <dt className="text-xs text-slate-500">Motivo da perda</dt>
                  <dd>{lead.lostReason}</dd>
                </div>
              )}
            </dl>
          </Card>
          <Card title="Contato">
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Nome</dt>
                <dd>{lead.contactName ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Telefone</dt>
                <dd>{lead.contactPhone ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">E-mail</dt>
                <dd className="break-all">{lead.contactEmail ?? "—"}</dd>
              </div>
            </dl>
          </Card>
          {proposals.length > 0 && (
            <Card title="Propostas">
              <ul className="space-y-2 text-sm">
                {proposals.map((pr) => (
                  <li key={pr.id}>
                    <Link className="font-medium text-brand-700 hover:underline" href={`/propostas/${pr.id}`}>
                      {pr.number}
                    </Link>{" "}
                    <span className="text-slate-600">
                      · {pr.planName} · {fmtMoney(pr.monthlyFee)} · {PROPOSAL_STATUS_LABEL[pr.status as ProposalStatus]}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Mapeamento do lead" description="O questionário completo que usamos para precificar e montar a proposta. Gere o link, copie e envie pelo WhatsApp: as respostas chegam aqui.">
            <div className="space-y-3">
              {lead.mappingSubmittedAt && <p className="text-xs text-emerald-700">📨 Mapeamento respondido pelo lead em {fmtDateTime(lead.mappingSubmittedAt)}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <form action={createLeadDiagnosisLinkAction.bind(null, id)}>
                  <button type="submit" className="btn-secondary btn-sm">🔗 {diagLink ? "Gerar novo link" : "Gerar link do mapeamento"}</button>
                </form>
                {diagLink && <CopyButton text={diagLink} label="Copiar link" />}
                {diagLink && (
                  <form action={revokeLeadDiagnosisLinkAction.bind(null, id)}>
                    <button type="submit" className="btn-secondary btn-sm">Desativar link</button>
                  </form>
                )}
              </div>
              {diagLink && <input readOnly value={diagLink} className="input text-xs" aria-label="Link do mapeamento" />}
              {diagLink && <p className="text-xs text-slate-500">O link vale por 30 dias.</p>}
              {mapping && (
                <>
                  <Link href={`/precificacao?lead=${id}`} className="btn-primary btn-sm inline-flex">💰 Precificar com estas respostas</Link>
                  <div className="space-y-4 border-t border-hair pt-4">
                    {DIAGNOSIS_SECTIONS.map((sec) => {
                      const rows = sec.questions.map((q) => ({ q, v: displayAnswer(mapping, q) })).filter((r) => r.v);
                      return rows.length ? (
                        <div key={sec.id}>
                          <p className="text-xs font-semibold text-brand-900">{sec.emoji} {sec.title}</p>
                          <dl className="mt-1 space-y-1 text-sm">
                            {rows.map(({ q, v }) => (
                              <div key={q.key}><dt className="text-xs text-slate-500">{q.label}</dt><dd className="font-medium text-slate-800">{v}</dd></div>
                            ))}
                          </dl>
                        </div>
                      ) : null;
                    })}
                  </div>
                </>
              )}
            </div>
          </Card>
          {Array.isArray(lead.diagnosticAnswers) && lead.diagnosticAnswers.length > 0 && (
            <Card title="Respostas do diagnóstico gratuito">
              <dl className="space-y-3 text-sm">
                {(lead.diagnosticAnswers as { pergunta: string; resposta: string }[]).map((a, i) => (
                  <div key={i}>
                    <dt className="text-slate-500">{a.pergunta}</dt>
                    <dd className="font-medium text-slate-800">{a.resposta}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
          {lead.notes && (
            <Card title="Observações">
              <p className="text-sm whitespace-pre-wrap text-slate-700">{lead.notes}</p>
            </Card>
          )}
        </div>
      </div>

      <Link href={`/crm/${id}/roteiro`} className="card mt-8 flex flex-wrap items-center gap-3 p-4 hover:border-brand-300">
        <span className="text-2xl">🎙️</span>
        <span className="flex-1">
          <span className="block font-semibold text-brand-900">Roteiro da reunião de diagnóstico</span>
          <span className="block text-sm text-slate-500">Checklist de falas e perguntas (SPIN), com espaço para anotações em cada parte e no final.</span>
        </span>
        <span className="btn-primary btn-sm">Abrir roteiro</span>
      </Link>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-brand-900">🧭 Jornada comercial deste lead</h2>
        {sp.inicio && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Data de início da etapa atualizada{Number(sp.inicio) > 0 ? `; ${sp.inicio} prazo(s) refeito(s)` : ""}.</p>}
        {sp.gerou && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{sp.gerou} tarefa(s) criada(s). Veja em Tarefas.</p>}
        {sp.erro && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.erro}</p>}
        <JourneyPanel
          view={journey}
          target={{ leadId: id }}
          back={`/crm/${id}`}
          today={todayStr}
          people={people.map((p) => ({ id: p.id, name: p.name }))}
          vars={{ nome: (lead.contactName ?? lead.companyName).split(" ")[0], empresa: lead.companyName, minhaNome: actor.name, minhaEmpresa: "Rosan Finanças", valor: lead.expectedFee ? fmtMoney(Number(lead.expectedFee)) : "{valor}", data: "{data}" }}
          canGenerate
        />
      </section>
    </>
  );
}
