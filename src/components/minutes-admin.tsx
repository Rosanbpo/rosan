import Link from "next/link";
import type { ReactNode } from "react";
import { MEETING_FORMAT, MEETING_STATUS, MEETING_TYPE, type MeetingStatus } from "@/domain/meetings";
import { STATUS_LABEL, type TaskStatus } from "@/domain/enums";
import { instantToLocalDate } from "@/domain/dates";
import { can, type Actor } from "@/domain/permissions";
import { cx } from "@/lib/ui";
import { APP_TIMEZONE } from "@/server/config";
import * as A from "@/app/actions/atas";
import { AgreementTaskDialog } from "@/components/agreement-task-dialog";
import { dbDateToLocalDate } from "@/domain/dates";
import { listMeetings, meetingsWithoutMinute } from "@/server/services/meetings";
import { getMinute, listMinutes } from "@/server/services/minutes";
import { assignableUsers } from "@/server/services/tasks";

const dt = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const dmy = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const Flash = ({ ok, erro }: { ok?: string; erro?: string }) => (ok ? <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{ok}</p> : erro ? <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{erro}</p> : null);
const Box = ({ title, hint, tone, children }: { title: string; hint?: string; tone?: "internal" | "shared"; children: ReactNode }) => (
  <section className={cx("card mb-4", tone === "internal" && "border-l-4 border-l-slate-400", tone === "shared" && "border-l-4 border-l-[#D2B37D]")}>
    <header className="border-b border-hair px-5 py-3.5">
      <h2 className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-brand-900">{title}{tone === "internal" && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">interno · nunca vai ao portal</span>}{tone === "shared" && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">pode ser compartilhado</span>}</h2>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </header>
    <div className="p-5">{children}</div>
  </section>
);
const TYPE_OPTS = Object.entries(MEETING_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>);

export async function MinutesTab({ actor, clientId, sp }: { actor: Actor; clientId: string; sp: Record<string, string | undefined> }) {
  if (sp.ata) return <MinuteView actor={actor} clientId={clientId} minuteId={sp.ata} sp={sp} />;
  const [meetings, free, minutes] = await Promise.all([
    listMeetings(actor, clientId),
    meetingsWithoutMinute(actor, clientId),
    listMinutes(actor, clientId, { from: sp.de || undefined, to: sp.ate || undefined, type: sp.tipo || undefined, state: sp.situacao === "ABERTAS" || sp.situacao === "CONCLUIDAS" ? sp.situacao : undefined }),
  ]);
  const today = instantToLocalDate(new Date(), APP_TIMEZONE);
  const upcoming = meetings.filter((m) => ["AGENDADA", "REAGENDADA"].includes(m.status));
  const rest = meetings.filter((m) => !["AGENDADA", "REAGENDADA"].includes(m.status));
  const mRow = (m: (typeof meetings)[number]) => {
    const date = dbDateToLocalDate(m.date);
    const open = ["AGENDADA", "REAGENDADA"].includes(m.status);
    return (
      <details key={m.id} className="rounded-xl border border-hair bg-white">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0"><p className="text-sm font-medium text-brand-900">{m.title}</p><p className="text-xs text-slate-500">{dmy(date)} · {m.startTime}{m.endTime ? `–${m.endTime}` : ""} · {MEETING_FORMAT[m.format as "ONLINE"]}{m.minute ? " · com ata" : ""}</p></div>
          <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", m.status === "CANCELADA" ? "bg-slate-100 text-slate-500" : m.status === "REALIZADA" ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800")}>{MEETING_STATUS[m.status as MeetingStatus]}</span>
        </summary>
        <div className="space-y-3 border-t border-hair p-4">
          {m.events.length > 0 && <ol className="space-y-1 border-l-2 border-hair pl-4 text-xs text-slate-600">{m.events.map((e) => <li key={e.id}>{dt(e.createdAt)} · {e.authorName ?? "Equipe"} · {e.summary}</li>)}</ol>}
          {open ? (
            <>
              <form action={A.updateMeetingAction.bind(null, clientId, m.id)} className="grid gap-2 sm:grid-cols-3">
                <input name="title" defaultValue={m.title} required className="input sm:col-span-3" aria-label="Assunto" />
                <input name="date" type="date" defaultValue={date} required className="input" aria-label="Data" />
                <input name="startTime" type="time" defaultValue={m.startTime} required className="input" aria-label="Início" />
                <input name="endTime" type="time" defaultValue={m.endTime ?? ""} className="input" aria-label="Término" />
                <select name="format" defaultValue={m.format} className="input" aria-label="Formato">{Object.entries(MEETING_FORMAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <input name="link" defaultValue={m.link ?? ""} placeholder="Link (https://…) se online" className="input" aria-label="Link" />
                <input name="location" defaultValue={m.location ?? ""} placeholder="Local, se presencial" className="input" aria-label="Local" />
                <select name="meetingType" defaultValue={m.meetingType} className="input" aria-label="Tipo">{TYPE_OPTS}</select>
                <textarea name="description" rows={2} defaultValue={m.description ?? ""} placeholder="Pauta (o cliente vê)" className="input sm:col-span-3" aria-label="Pauta" />
                <div className="sm:col-span-3"><button className="btn-secondary btn-sm">Salvar e reagendar</button> <span className="text-xs text-slate-500">Mudou data, horário, link ou local? O cliente é avisado.</span></div>
              </form>
              <div className="flex flex-wrap gap-2">
                <form action={A.meetingStatusAction.bind(null, clientId, m.id, "REALIZADA")}><button className="btn-secondary btn-sm">Marcar como realizada</button></form>
                <form action={A.meetingStatusAction.bind(null, clientId, m.id, "CANCELADA")} className="flex gap-2"><input name="reason" placeholder="Motivo (opcional)" className="input w-48" aria-label="Motivo" /><button className="btn-ghost btn-sm text-red-700">Cancelar reunião</button></form>
              </div>
            </>
          ) : m.description && <p className="whitespace-pre-line text-sm text-slate-700">{m.description}</p>}
        </div>
      </details>
    );
  };
  return (
    <>
      <Flash ok={sp.ok} erro={sp.erro} />
      <Box title="Nova reunião" hint="Cadastre uma vez. Ela aparece no portal do cliente sozinha, sem cadastrar de novo.">
        <form action={A.createMeetingAction.bind(null, clientId)} className="grid gap-3 md:grid-cols-3">
          <label className="text-sm md:col-span-3">Assunto<input name="title" required minLength={3} maxLength={200} className="input mt-1" placeholder="Ex.: Reunião de acompanhamento financeiro" /></label>
          <label className="text-sm">Data<input name="date" type="date" required defaultValue={today} className="input mt-1" /></label>
          <label className="text-sm">Início<input name="startTime" type="time" required className="input mt-1" /></label>
          <label className="text-sm">Término (opcional)<input name="endTime" type="time" className="input mt-1" /></label>
          <label className="text-sm">Formato<select name="format" className="input mt-1">{Object.entries(MEETING_FORMAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm">Link (se online)<input name="link" className="input mt-1" placeholder="https://" /></label>
          <label className="text-sm">Local (se presencial)<input name="location" className="input mt-1" /></label>
          <label className="text-sm">Tipo<select name="meetingType" defaultValue="ACOMPANHAMENTO" className="input mt-1">{TYPE_OPTS}</select></label>
          <label className="text-sm md:col-span-2">Pauta (o cliente vê)<input name="description" maxLength={4000} className="input mt-1" /></label>
          <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" name="avisar" defaultChecked /> Avisar o cliente por e-mail (usuários ativos do portal)</label>
          <div className="md:col-span-3"><button className="btn-primary btn-sm">Cadastrar reunião</button></div>
        </form>
      </Box>
      <Box title={`Próximas reuniões (${upcoming.length})`}>{upcoming.length === 0 ? <p className="text-sm text-slate-500">Nenhuma reunião agendada.</p> : <div className="space-y-2">{[...upcoming].reverse().map(mRow)}</div>}</Box>
      <Box title="Nova ata" hint="Escolha uma reunião já cadastrada para preencher os dados sozinhos, ou crie uma ata avulsa.">
        <form action={A.createMinuteAction.bind(null, clientId)} className="grid gap-3 md:grid-cols-3">
          <label className="text-sm md:col-span-3">Reunião cadastrada (opcional)<select name="meetingId" className="input mt-1"><option value="">Ata avulsa (sem reunião cadastrada)</option>{free.map((m) => <option key={m.id} value={m.id}>{dmy(dbDateToLocalDate(m.date))} · {m.title}</option>)}</select></label>
          <label className="text-sm md:col-span-2">Assunto (vem da reunião, se escolhida)<input name="title" maxLength={200} className="input mt-1" /></label>
          <label className="text-sm">Tipo<select name="meetingType" className="input mt-1"><option value="">Da reunião ou outra</option>{TYPE_OPTS}</select></label>
          <label className="text-sm">Data<input name="date" type="date" className="input mt-1" /></label>
          <label className="text-sm">Horário<input name="startTime" type="time" className="input mt-1" /></label>
          <label className="text-sm">Participantes<input name="participants" maxLength={500} className="input mt-1" /></label>
          <div className="md:col-span-3"><button className="btn-primary btn-sm">Criar ata</button></div>
        </form>
      </Box>
      <Box title="Atas">
        <form className="mb-4 flex flex-wrap items-end gap-2 text-sm" method="get">
          <input type="hidden" name="aba" value="reunioes" />
          <label>De<input name="de" type="date" defaultValue={sp.de} className="input mt-1" /></label>
          <label>Até<input name="ate" type="date" defaultValue={sp.ate} className="input mt-1" /></label>
          <label>Tipo<select name="tipo" defaultValue={sp.tipo ?? ""} className="input mt-1"><option value="">Todos</option>{TYPE_OPTS}</select></label>
          <label>Tarefas<select name="situacao" defaultValue={sp.situacao ?? ""} className="input mt-1"><option value="">Todas</option><option value="ABERTAS">Com tarefas em aberto</option><option value="CONCLUIDAS">Tudo concluído</option></select></label>
          <button className="btn-secondary btn-sm">Filtrar</button>
        </form>
        {minutes.length === 0 ? <p className="text-sm text-slate-500">Nenhuma ata encontrada.</p> : (
          <ul className="divide-y divide-hair">
            {minutes.map((m) => (
              <li key={m.id}><Link href={`/clientes/${clientId}?aba=reunioes&ata=${m.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-50">
                <div className="min-w-0"><p className="text-sm font-medium text-brand-900">{m.title}</p><p className="text-xs text-slate-500">{dmy(m.date)} · {MEETING_TYPE[m.meetingType as "OUTRA"]}{m.participants ? ` · ${m.participants}` : ""}</p></div>
                <p className="text-xs text-slate-600">{m.agreements} {m.agreements === 1 ? "acordo" : "acordos"} · {m.tasks.total} {m.tasks.total === 1 ? "tarefa" : "tarefas"}{m.tasks.total > 0 && ` (${m.tasks.open} em aberto)`}</p>
              </Link></li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-slate-500">As atas anteriores, escritas no formato antigo, continuam na aba <Link href={`/clientes/${clientId}?aba=atas`} className="underline">Atas (formato anterior)</Link>.</p>
      </Box>
      {rest.length > 0 && <Box title={`Histórico de reuniões (${rest.length})`}><div className="space-y-2">{rest.map(mRow)}</div></Box>}
    </>
  );
}

async function MinuteView({ actor, clientId, minuteId, sp }: { actor: Actor; clientId: string; minuteId: string; sp: Record<string, string | undefined> }) {
  const [m, users] = await Promise.all([getMinute(actor, minuteId), assignableUsers(actor, clientId)]);
  if (m.clientId !== clientId) return <p className="text-sm text-red-700">Ata não encontrada.</p>;
  const today = instantToLocalDate(new Date(), APP_TIMEZONE);
  const publish = can(actor, "tasks.plan");
  const assignees = users.map((u) => ({ id: u.id, name: u.name }));
  const rosan = m.tasks.filter((t) => !t.forClient);
  const cliente = m.tasks.filter((t) => t.forClient);
  const toPublish = m.agreements.some((a) => a.shareMarked && !a.sharedAt) || cliente.some((t) => !t.portalPublishedAt && m.agreements.some((a) => a.id === t.agreementId && a.shareMarked));
  const taskLine = (t: (typeof m.tasks)[number]) => (
    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <Link href={`/tarefas/${t.id}`} className="font-medium text-brand-900 hover:underline">{t.title}</Link>
      <span className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <span>{t.assignee?.name ?? "—"}</span><span>prazo {t.dueAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5">{STATUS_LABEL[t.status as TaskStatus]}</span>
        {t.forClient && (t.portalPublishedAt ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-900">no portal</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5">não publicada</span>)}
        {t.clientDeclaredAt && t.status !== "CONCLUIDA" && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-800">cliente informou que cumpriu: conferir</span>}
      </span>
    </li>
  );
  return (
    <>
      <Flash ok={sp.ok} erro={sp.erro} />
      <p className="mb-3"><Link href={`/clientes/${clientId}?aba=reunioes`} className="text-sm text-brand-700 hover:underline">← Voltar para reuniões e atas</Link></p>
      <Box title="1. Identificação da reunião">
        <form action={A.updateMinuteAction.bind(null, clientId, m.id)} className="grid gap-3 md:grid-cols-3">
          <label className="text-sm md:col-span-2">Assunto<input name="title" defaultValue={m.title} required className="input mt-1" /></label>
          <label className="text-sm">Tipo<select name="meetingType" defaultValue={m.meetingType} className="input mt-1">{TYPE_OPTS}</select></label>
          <label className="text-sm">Data<input name="date" type="date" defaultValue={m.dateLocal} className="input mt-1" /></label>
          <label className="text-sm">Horário<input name="startTime" type="time" defaultValue={m.startTime ?? ""} className="input mt-1" /></label>
          <label className="text-sm">Participantes<input name="participants" defaultValue={m.participants ?? ""} className="input mt-1" /></label>
          <p className="text-xs text-slate-500 md:col-span-3">Cliente: {m.client.tradeName} · Registro feito por {m.recordedBy ?? "—"}{m.meetingId ? " · ligada a uma reunião da agenda" : ""}</p>
          <div className="md:col-span-3"><button className="btn-secondary btn-sm">Salvar identificação</button></div>
        </form>
      </Box>
      <Box title="2. Registro interno" tone="internal" hint="Assuntos, dificuldades, decisões e orientações. Só a equipe lê. Cada edição guarda a versão anterior e quem alterou.">
        <form action={A.updateMinuteAction.bind(null, clientId, m.id)} className="space-y-2">
          <textarea name="internalNotes" rows={10} defaultValue={m.internalNotes} className="input w-full" aria-label="Registro interno" />
          <button className="btn-primary btn-sm">Salvar registro interno</button>
        </form>
      </Box>
      <Box title="3. O que ficou acordado" tone="shared" hint="Marcar para compartilhar não publica. Você revisa e publica no passo 4.">
        {m.agreements.length === 0 ? <p className="text-sm text-slate-500">Nenhum acordo ainda. Um acordo pode existir sem gerar tarefa.</p> : (
          <ul className="space-y-3">
            {m.agreements.map((a) => (
              <li key={a.id} className="rounded-xl border border-hair bg-white p-3">
                <form action={A.updateAgreementAction.bind(null, clientId, m.id, a.id)} className="space-y-2">
                  <textarea name="description" rows={2} defaultValue={a.description} className="input w-full" aria-label="Acordo" />
                  <input name="context" defaultValue={a.context ?? ""} placeholder="Contexto ou observação (interno)" className="input w-full" aria-label="Contexto interno" />
                  <button className="btn-ghost btn-sm">Salvar acordo</button>
                </form>
                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-hair pt-2">
                  <form action={A.shareAgreementAction.bind(null, clientId, m.id, a.id, !a.shareMarked)}><button className={cx("btn-sm", a.shareMarked ? "btn-primary" : "btn-secondary")}>{a.shareMarked ? "✓ Marcado para compartilhar" : "Compartilhar com o cliente"}</button></form>
                  {a.sharedAt && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-900">publicado no portal</span>}
                  <AgreementTaskDialog action={A.agreementTaskAction.bind(null, clientId, m.id, a.id)} agreement={a.description} assignees={assignees} me={actor.userId} today={today} />
                  {a.sharedAt && publish && <form action={A.unpublishAgreementAction.bind(null, clientId, m.id, a.id)}><button className="btn-ghost btn-sm">Retirar do portal</button></form>}
                  {!a.sharedAt && <form action={A.deleteAgreementAction.bind(null, clientId, m.id, a.id)}><button className="btn-ghost btn-sm text-red-700">Excluir</button></form>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <form action={A.addAgreementAction.bind(null, clientId, m.id)} className="mt-4 grid gap-2 border-t border-hair pt-3 md:grid-cols-[1fr_auto]">
          <input name="description" required minLength={3} maxLength={1000} className="input" placeholder="O que ficou acordado" aria-label="Novo acordo" />
          <button className="btn-primary btn-sm">Adicionar acordo</button>
          <input name="context" maxLength={2000} className="input md:col-span-2" placeholder="Contexto ou observação (interno, opcional)" aria-label="Contexto" />
          <label className="flex items-center gap-2 text-xs text-slate-600 md:col-span-2"><input type="checkbox" name="share" /> Marcar para compartilhar com o cliente</label>
        </form>
      </Box>
      <Box title="4. Plano de ação e publicação" hint="As tarefas são as tarefas comuns da Central. Alterar ou concluir lá reflete aqui e no portal.">
        <h3 className="text-sm font-semibold text-brand-900">Tarefas da Rosan <span className="text-xs font-normal text-slate-500">(privadas)</span></h3>
        {rosan.length === 0 ? <p className="mb-3 text-sm text-slate-500">Nenhuma.</p> : <ul className="mb-3 divide-y divide-hair">{rosan.map(taskLine)}</ul>}
        <h3 className="text-sm font-semibold text-brand-900">Tarefas do cliente</h3>
        {cliente.length === 0 ? <p className="mb-3 text-sm text-slate-500">Nenhuma.</p> : <ul className="mb-3 divide-y divide-hair">{cliente.map(taskLine)}</ul>}
        {publish ? (
          <form action={A.publishCommitmentsAction.bind(null, clientId, m.id)} className="flex flex-wrap items-center gap-3 border-t border-hair pt-3">
            <button className="btn-primary" disabled={!toPublish}>Publicar no portal</button>
            <span className="text-xs text-slate-500">Publica só os acordos marcados e as tarefas do cliente ligadas a eles, e avisa o cliente uma vez. A ata e o registro interno nunca são publicados.</span>
          </form>
        ) : <p className="border-t border-hair pt-3 text-xs text-slate-500">A publicação no portal é feita por gestores e administradores.</p>}
      </Box>
      <Box title="5. Histórico de alterações" tone="internal">
        <ol className="space-y-2 border-l-2 border-hair pl-4 text-sm">
          {m.events.map((e) => (
            <li key={e.id}><span className="text-xs text-slate-500">{dt(e.createdAt)} · {e.authorName ?? "Equipe"}</span><p className="text-slate-700">{e.summary}</p>{e.detail && <details className="text-xs text-slate-500"><summary className="cursor-pointer">Ver versão anterior</summary><p className="mt-1 whitespace-pre-line rounded bg-slate-50 p-2">{e.detail}</p></details>}</li>
          ))}
        </ol>
      </Box>
    </>
  );
}
