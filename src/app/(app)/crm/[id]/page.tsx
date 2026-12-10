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

const ABAS = [{ key: "geral" }, { key: "mapeamento" }, { key: "propostas" }, { key: "jornada" }] as const;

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

  const aba = (["geral", "mapeamento", "propostas", "jornada"] as const).find((a) => a === sp.aba) ?? "geral";
  const tab = (key: (typeof ABAS)[number]["key"], label: string, badge?: string) => (
    <Link key={key} href={`/crm/${id}${key === "geral" ? "" : `?aba=${key}`}`} className={`flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium ${aba === key ? "border-brand-700 text-brand-700" : "border-transparent text-slate-500 hover:text-brand-900"}`}>
      {label}
      {badge && <span className="rounded-full bg-brand-50 px-1.5 text-xs text-brand-700 ring-1 ring-brand-200 ring-inset">{badge}</span>}
    </Link>
  );
  const phoneDigits = (lead.contactPhone ?? "").replace(/\D/g, "");
  const wa = phoneDigits ? `https://wa.me/${phoneDigits.length <= 11 ? `55${phoneDigits}` : phoneDigits}` : null;

  return (
    <>
      <PageHeader
        breadcrumb={{ href: "/crm", label: "CRM comercial" }}
        title={lead.companyName}
        description={`${LEAD_STAGE_LABEL[stage]}${lead.source ? ` · origem: ${lead.source}` : ""}`}
        actions={
          <>
            <Link href={mapping ? `/precificacao?lead=${id}` : `/precificacao?empresa=${encodeURIComponent(lead.companyName)}`} className="btn-secondary">🧭 Precificar</Link>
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
                confirm="Criar um cliente em implantação a partir deste lead? Os dados de contato, a mensalidade e as respostas do mapeamento serão copiados."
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
          . As respostas do mapeamento também estão no cadastro do cliente.
        </p>
      )}

      <section aria-label="Resumo do lead" className="card mb-5 grid gap-x-6 gap-y-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs text-slate-500">Mensalidade esperada</p>
          <p className="text-lg font-semibold text-brand-900">{fmtMoney(lead.expectedFee === null ? null : Number(lead.expectedFee))}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Próxima ação</p>
          <p className="text-sm font-medium text-slate-800">{lead.nextAction ?? "—"}</p>
          {lead.nextActionAt && <p className="text-xs text-slate-500">{fmtLocalDate(dbDateToLocalDate(lead.nextActionAt))}</p>}
        </div>
        <div>
          <p className="text-xs text-slate-500">Contato</p>
          <p className="text-sm font-medium text-slate-800">{lead.contactName ?? "—"}</p>
          <p className="text-xs text-slate-600">
            {lead.contactPhone && (wa ? <a href={wa} target="_blank" rel="noreferrer" className="underline">{lead.contactPhone}</a> : lead.contactPhone)}
            {lead.contactPhone && lead.contactEmail && " · "}
            {lead.contactEmail && <a href={`mailto:${lead.contactEmail}`} className="break-all underline">{lead.contactEmail}</a>}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Responsável</p>
          <p className="text-sm font-medium text-slate-800">{lead.owner?.name ?? "—"}</p>
          <p className="text-xs text-slate-500">{lead.cnpj ? `CNPJ ${lead.cnpj}` : mapping ? "Ainda sem CNPJ" : ""}</p>
        </div>
      </section>

      <nav aria-label="Seções do lead" className="mb-5 flex flex-wrap gap-1 border-b border-hair">
        {tab("geral", "📋 Visão geral")}
        {tab("mapeamento", "🔎 Mapeamento", mapping ? "respondido" : lead.mappingToken ? "link enviado" : undefined)}
        {tab("propostas", "📄 Propostas", proposals.length ? String(proposals.length) : undefined)}
        {tab("jornada", "🧭 Jornada")}
      </nav>

      {aba === "geral" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card title="Etapa do funil">
              <ActionForm action={changeLeadStageAction.bind(null, id)} className="grid gap-3 sm:grid-cols-[14rem_1fr_auto] sm:items-start">
                <Field label="Mover para" name="stage">
                  <select id="stage" name="stage" className="input" defaultValue={stage} disabled={!!lead.convertedClientId}>
                    {LEAD_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {LEAD_STAGE_LABEL[st]}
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
                  <dt className="text-xs text-slate-500">Serviços de interesse</dt>
                  <dd>{lead.servicesInterest.length ? lead.servicesInterest.join(", ") : "—"}</dd>
                </div>
                {lead.lostReason && (
                  <div>
                    <dt className="text-xs text-slate-500">Motivo da perda</dt>
                    <dd>{lead.lostReason}</dd>
                  </div>
                )}
              </dl>
            </Card>
            {lead.notes && (
              <Card title="Observações">
                <p className="text-sm whitespace-pre-wrap text-slate-700">{lead.notes}</p>
              </Card>
            )}
            {Array.isArray(lead.diagnosticAnswers) && lead.diagnosticAnswers.length > 0 && (
              <Card title="Respostas do diagnóstico gratuito" description="Vieram do diagnóstico financeiro gratuito do site.">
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
            <Link href={`/crm/${id}/roteiro`} className="card flex items-center gap-3 p-4 hover:border-brand-300">
              <span className="text-2xl">🎙️</span>
              <span className="flex-1">
                <span className="block font-semibold text-brand-900">Roteiro da reunião de diagnóstico</span>
                <span className="block text-xs text-slate-500">Checklist de falas e perguntas, com espaço para anotações.</span>
              </span>
            </Link>
          </div>
        </div>
      )}

      {aba === "mapeamento" && (
        <div className="space-y-6">
          <Card title="Link do mapeamento" description="O questionário que o lead responde sozinho. Gere o link, copie e envie pelo WhatsApp: as respostas chegam aqui e seguem para o cadastro quando ele virar cliente.">
            <div className="space-y-3">
              {mapping && lead.mappingSubmittedAt && <p className="text-sm text-emerald-700">📨 Respondido em {fmtDateTime(lead.mappingSubmittedAt)}</p>}
              {!mapping && diagLink && <p className="text-sm text-amber-700">⏳ Link enviado, aguardando as respostas.</p>}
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
            </div>
          </Card>

          {mapping ? (
            <Card
              title="Respostas do mapeamento"
              actions={
                <div className="flex flex-wrap gap-2">
                  <a href={`/crm/${id}/mapeamento.pdf`} className="btn-secondary btn-sm">📄 Baixar PDF</a>
                  <Link href={`/precificacao?lead=${id}`} className="btn-primary btn-sm">💰 Precificar com estas respostas</Link>
                </div>
              }
            >
              <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
                {DIAGNOSIS_SECTIONS.map((sec) => {
                  const rows = sec.questions.map((q) => ({ q, v: displayAnswer(mapping, q) })).filter((r) => r.v);
                  return rows.length ? (
                    <div key={sec.id} className="rounded-lg border border-hair p-4">
                      <p className="text-sm font-semibold text-brand-900">{sec.emoji} {sec.title}</p>
                      <dl className="mt-2 space-y-2 text-sm">
                        {rows.map(({ q, v }) => (
                          <div key={q.key}><dt className="text-xs text-slate-500">{q.label}</dt><dd className="font-medium whitespace-pre-wrap text-slate-800">{v}</dd></div>
                        ))}
                      </dl>
                    </div>
                  ) : null;
                })}
              </div>
            </Card>
          ) : (
            <p className="text-sm text-slate-500">As respostas aparecem aqui assim que o lead enviar o mapeamento.</p>
          )}
        </div>
      )}

      {aba === "propostas" && (
        <Card title="Propostas" actions={<Link href={`/propostas/nova?leadId=${id}`} className="btn-primary btn-sm">Nova proposta</Link>}>
          {proposals.length ? (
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
          ) : (
            <p className="text-sm text-slate-500">Nenhuma proposta ainda. Precifique e gere a proposta quando o mapeamento chegar.</p>
          )}
        </Card>
      )}

      {aba === "jornada" && (
        <section>
          {sp.inicio && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Data de início da etapa atualizada{Number(sp.inicio) > 0 ? `; ${sp.inicio} prazo(s) refeito(s)` : ""}.</p>}
          {sp.gerou && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{sp.gerou} tarefa(s) criada(s). Veja em Tarefas.</p>}
          {sp.erro && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.erro}</p>}
          <JourneyPanel
            view={journey}
            target={{ leadId: id }}
            back={`/crm/${id}?aba=jornada`}
            today={todayStr}
            people={people.map((p) => ({ id: p.id, name: p.name }))}
            vars={{ nome: (lead.contactName ?? lead.companyName).split(" ")[0], empresa: lead.companyName, minhaNome: actor.name, minhaEmpresa: "Rosan Finanças", valor: lead.expectedFee ? fmtMoney(Number(lead.expectedFee)) : "{valor}", data: "{data}" }}
            canGenerate
          />
        </section>
      )}
    </>
  );
}
