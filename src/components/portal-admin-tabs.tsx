import Link from "next/link";
import type { ReactNode } from "react";
import { REPORT_TYPE, REQUEST_CATEGORIES, REQUEST_CHANNEL, REQUEST_KIND, REQUEST_STATUS, competenceLabel, type ReportType, type RequestStatus } from "@/domain/client-requests";
import { cx } from "@/lib/ui";
import type { Actor } from "@/domain/permissions";
import { listClientReports, listPublishedClosings } from "@/server/services/client-reports";
import { listClientRequests } from "@/server/services/client-requests";
import { listOutbox } from "@/server/services/notify";
import { clientRecipients } from "@/server/services/notify";
import * as A from "@/app/actions/portal-publicacao";

const dt = (d: Date | null) => (d ? d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—");
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10).split("-").reverse().join("/") : null);

const Flash = ({ ok, erro }: { ok?: string; erro?: string }) => (ok ? <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{ok}</p> : erro ? <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p> : null);
const Box = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="card mb-4"><header className="border-b border-hair px-5 py-3.5"><h2 className="text-[15px] font-semibold text-brand-900">{title}</h2>{hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}</header><div className="p-5">{children}</div></section>
);
const TONE: Record<string, string> = { RASCUNHO: "bg-slate-100 text-slate-700", PUBLICADA: "bg-amber-100 text-amber-900", EM_ANALISE: "bg-sky-100 text-sky-800", CONCLUIDA: "bg-emerald-100 text-emerald-800", CANCELADA: "bg-slate-100 text-slate-500" };

export async function RequestsTab({ actor, clientId, sp }: { actor: Actor; clientId: string; sp: Record<string, string | undefined> }) {
  const [list, recipients] = await Promise.all([listClientRequests(actor, clientId), clientRecipients(actor.organizationId, clientId)]);
  const drafts = list.filter((r) => r.status === "RASCUNHO");
  const open = list.filter((r) => !["RASCUNHO", "CONCLUIDA", "CANCELADA"].includes(r.status));
  const closed = list.filter((r) => ["CONCLUIDA", "CANCELADA"].includes(r.status));
  const row = (r: (typeof list)[number]) => (
    <details key={r.id} id={r.id} open={sp.sol === r.id} className="group rounded-xl border border-hair bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0"><p className="text-sm font-medium text-brand-900">{r.title}</p><p className="text-xs text-slate-500">{r.code} · {REQUEST_KIND[r.kind as keyof typeof REQUEST_KIND]}{r.category ? ` · ${r.category}` : ""}{r.dueOn ? ` · prazo ${day(r.dueOn)}` : ""}{r.publishedAt ? ` · publicada em ${dt(r.publishedAt)}` : ""}</p></div>
        <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[r.status])}>{REQUEST_STATUS[r.status as RequestStatus]}</span>
      </summary>
      <div className="space-y-4 border-t border-hair p-4">
        <p className="whitespace-pre-line text-sm text-slate-700">{r.description}</p>
        {r.events.length > 0 && (
          <ol className="space-y-1.5 border-l-2 border-hair pl-4 text-sm">
            {r.events.map((e) => (
              <li key={e.id}><span className="text-xs text-slate-500">{dt(e.createdAt)} · {e.authorType === "GESTORA" ? (e.authorName ?? "Equipe") : "Sistema"}{!e.visibleToClient && " · interno"} · {e.toStatus ? `status: ${REQUEST_STATUS[e.toStatus as RequestStatus]}` : e.kind.toLowerCase().replace(/_/g, " ")}</span>{e.body && <p className="whitespace-pre-line text-slate-700">{e.body}</p>}</li>
            ))}
          </ol>
        )}
        {r.status === "RASCUNHO" ? (
          <div className="space-y-3">
            <form action={A.updateRequestAction.bind(null, clientId, r.id)} className="grid gap-2 sm:grid-cols-2">
              <input name="title" defaultValue={r.title} className="input" aria-label="Título" />
              <input name="dueOn" type="date" defaultValue={r.dueOn?.toISOString().slice(0, 10) ?? ""} className="input" aria-label="Prazo" />
              <textarea name="description" rows={3} defaultValue={r.description} className="input sm:col-span-2" aria-label="Descrição" />
              <button className="btn-secondary btn-sm w-fit">Salvar rascunho</button>
            </form>
            <form action={A.deleteDraftAction.bind(null, clientId, r.id)}><button className="text-sm text-red-700 hover:underline">Excluir rascunho</button></form>
          </div>
        ) : (
          <div className="space-y-4">
            <form action={A.setRequestStatusAction.bind(null, clientId, r.id)} className="space-y-2">
              <textarea name="note" rows={2} placeholder="Observação sobre a mudança de status (aparece no histórico do portal)" className="input w-full" aria-label="Observação" />
              <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" name="avisar" /> Avisar o cliente por e-mail desta atualização</label>
              <div className="flex flex-wrap gap-2">
                {r.status !== "EM_ANALISE" && !["CONCLUIDA", "CANCELADA"].includes(r.status) && <button name="status" value="EM_ANALISE" className="btn-primary btn-sm">Marcar como Em análise pela Rosan</button>}
                {!["CONCLUIDA", "CANCELADA"].includes(r.status) && <button name="status" value="CONCLUIDA" className="btn-secondary btn-sm">Dar baixa (Concluída)</button>}
                {["CONCLUIDA", "CANCELADA", "EM_ANALISE"].includes(r.status) && <button name="status" value="PUBLICADA" className="btn-secondary btn-sm">Reabrir (Pendente)</button>}
                {!["CONCLUIDA", "CANCELADA"].includes(r.status) && <button name="status" value="CANCELADA" className="btn-ghost btn-sm text-red-700">Cancelar</button>}
              </div>
              <p className="text-xs text-slate-500">Só a equipe Rosan muda o status; o portal atualiza na hora. O e-mail só sai se você marcar a opção acima.</p>
            </form>
            <form action={A.internalNoteAction.bind(null, clientId, r.id)} className="flex gap-2"><input name="note" className="input flex-1" placeholder="Nota interna (o cliente não vê)" aria-label="Nota interna" /><button className="btn-secondary btn-sm">Salvar nota</button></form>
          </div>
        )}
      </div>
    </details>
  );
  return (
    <>
      <Flash ok={sp.ok} erro={sp.erro} />
      <Box title="Nova pendência para o cliente" hint="Fica como rascunho: o cliente não vê e nenhum e-mail é enviado até você publicar. O cliente retorna por WhatsApp ou e-mail, não pelo portal.">
        <form action={A.createRequestAction.bind(null, clientId)} className="grid gap-3 md:grid-cols-2">
          <label className="text-sm">Título<input name="title" required minLength={3} maxLength={200} className="input mt-1" placeholder="Ex.: Extrato de outubro" /></label>
          <label className="text-sm">Tipo<select name="kind" className="input mt-1">{Object.entries(REQUEST_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm md:col-span-2">Descrição da pendência<textarea name="description" required rows={3} maxLength={4000} className="input mt-1" /></label>
          <label className="text-sm md:col-span-2">Orientação: o que o cliente precisa fazer<textarea name="orientation" rows={2} maxLength={1000} className="input mt-1" placeholder="Ex.: Envie o extrato de outubro em PDF" /></label>
          <label className="text-sm">Canal para o retorno<select name="channel" className="input mt-1" defaultValue="WHATSAPP">{Object.entries(REQUEST_CHANNEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm">Categoria<select name="category" className="input mt-1"><option value="">—</option>{REQUEST_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="text-sm">Prazo (opcional)<input name="dueOn" type="date" className="input mt-1" /></label>
          <div className="md:col-span-2"><button className="btn-primary btn-sm">Salvar como rascunho</button></div>
        </form>
      </Box>
      <Box title={`Rascunhos (${drafts.length})`} hint="Prepare durante a rotina e publique tudo de uma vez: o cliente recebe um único e-mail.">
        {drafts.length === 0 ? <p className="text-sm text-slate-500">Nenhum rascunho.</p> : (
          <div className="space-y-2">
            {drafts.map(row)}
            <form action={A.publishRequestsAction.bind(null, clientId)} className="flex flex-wrap items-center gap-3 pt-2">
              <button className="btn-primary">Publicar {drafts.length} rascunho(s) no portal</button>
              <span className="text-xs text-slate-500">{recipients.length === 0 ? "Atenção: nenhum usuário do portal ativo. Convide alguém em Dados e acessos para o cliente ver e receber o e-mail." : `E-mail para ${recipients.map((r) => r.email).join(", ")}.`}</span>
            </form>
          </div>
        )}
      </Box>
      <Box title={`Em andamento (${open.length})`}>{open.length === 0 ? <p className="text-sm text-slate-500">Nada em andamento.</p> : <div className="space-y-2">{open.map(row)}</div>}</Box>
      {closed.length > 0 && <Box title={`Encerradas (${closed.length})`}><div className="space-y-2">{closed.map(row)}</div></Box>}
    </>
  );
}

export async function ReportsTab({ actor, clientId, sp }: { actor: Actor; clientId: string; sp: Record<string, string | undefined> }) {
  const list = await listClientReports(actor, clientId);
  const drafts = list.filter((r) => r.status === "RASCUNHO");
  const now = new Date();
  const m = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prev = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
  return (
    <>
      <Flash ok={sp.ok} erro={sp.erro} />
      <Box title="Anexar relatório" hint="O relatório entra como rascunho. Só aparece no portal e só avisa o cliente quando você publicar.">
        <form action={A.addReportAction.bind(null, clientId)} className="grid gap-3 md:grid-cols-2" encType="multipart/form-data">
          <label className="text-sm">Tipo<select name="type" className="input mt-1">{Object.entries(REPORT_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm">Competência<input type="month" name="competence" defaultValue={prev} required className="input mt-1" /></label>
          <label className="text-sm">Título (opcional)<input name="title" maxLength={120} className="input mt-1" placeholder="Gerado automaticamente" /></label>
          <label className="text-sm md:col-span-2">Descrição (opcional)<input name="description" maxLength={300} className="input mt-1" /></label>
          <label className="text-sm">Arquivo (PDF, Excel, CSV, Word ou imagem, até 8 MB)<input type="file" name="arquivo" required accept=".pdf,.xlsx,.xls,.csv,.docx,.png,.jpg,.jpeg" className="input mt-1" /></label>
          <div className="md:col-span-2"><button className="btn-primary btn-sm">Anexar como rascunho</button></div>
        </form>
      </Box>
      <Box title="Relatórios">
        {list.length === 0 ? <p className="text-sm text-slate-500">Nenhum relatório anexado.</p> : (
          <>
            <ul className="divide-y divide-hair">
              {list.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0"><p className="font-medium text-brand-900">{r.title}</p><p className="text-xs text-slate-500">{REPORT_TYPE[r.type as ReportType]} · {competenceLabel(r.competence)} · {(r.size / 1024).toFixed(0)} KB{r.publishedAt ? ` · publicado em ${dt(r.publishedAt)}` : ""}</p></div>
                  <div className="flex items-center gap-2">
                    <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", r.status === "PUBLICADO" ? "bg-emerald-100 text-emerald-800" : r.status === "RETIRADO" ? "bg-slate-100 text-slate-500" : "bg-slate-100 text-slate-700")}>{r.status === "PUBLICADO" ? "Publicado" : r.status === "RETIRADO" ? "Retirado" : "Rascunho"}</span>
                    <a href={`/clientes/${clientId}/relatorios/${r.id}/arquivo`} className="btn-secondary btn-sm" target="_blank" rel="noopener noreferrer">Abrir</a>
                    {r.status === "PUBLICADO" && <form action={A.withdrawReportAction.bind(null, clientId, r.id)}><button className="btn-ghost btn-sm">Retirar do portal</button></form>}
                    {r.status === "RASCUNHO" && <form action={A.deleteReportAction.bind(null, clientId, r.id)}><button className="btn-ghost btn-sm text-red-700">Excluir</button></form>}
                  </div>
                </li>
              ))}
            </ul>
            {drafts.length > 0 && <form action={A.publishReportsAction.bind(null, clientId)} className="mt-4"><button className="btn-primary">Publicar {drafts.length} relatório(s) no portal</button></form>}
          </>
        )}
      </Box>
    </>
  );
}

export async function PortalTab({ actor, clientId, sp }: { actor: Actor; clientId: string; sp: Record<string, string | undefined> }) {
  const [closings, outbox, recipients] = await Promise.all([listPublishedClosings(clientId, actor.organizationId), listOutbox(actor, { clientId }), clientRecipients(actor.organizationId, clientId)]);
  const now = new Date();
  const m = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prev = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
  const failed = outbox.filter((o) => o.status === "FALHOU").length;
  return (
    <>
      <Flash ok={sp.ok} erro={sp.erro} />
      <Box title="Portal do Cliente" hint="O portal é atualizado sozinho com o que você publica aqui. Confira como o cliente vê.">
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/clientes/${clientId}/portal-previa`} target="_blank" className="btn-primary">Visualizar Portal do Cliente</Link>
          <p className="text-sm text-slate-600">{recipients.length === 0 ? "Nenhum usuário do portal ativo ainda. Convide em Dados e acessos." : `${recipients.length} usuário(s) ativo(s): ${recipients.map((r) => r.email).join(", ")}.`}</p>
        </div>
      </Box>
      <Box title="Fechamento e dashboard" hint="Disponibilizar o fechamento registra a competência no portal e avisa o cliente. As competências anteriores permanecem.">
        <form action={A.publishClosingAction.bind(null, clientId)} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Competência<input type="month" name="competence" defaultValue={prev} required className="input mt-1" /></label>
          <label className="text-sm">Observação (opcional)<input name="note" maxLength={300} className="input mt-1 w-64" /></label>
          <button className="btn-primary btn-sm">Disponibilizar fechamento</button>
        </form>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">O dashboard com gráficos e indicadores ainda não foi desenvolvido. Até lá, o portal mostra “Dashboard em implantação” e lista as competências disponibilizadas, sem números inventados.</p>
        {closings.length > 0 && <ul className="mt-4 divide-y divide-hair text-sm">{closings.map((c) => <li key={c.id} className="flex justify-between py-2"><span className="font-medium capitalize text-brand-900">{competenceLabel(c.competence)}</span><span className="text-xs text-slate-500">disponibilizado em {dt(c.publishedAt)}</span></li>)}</ul>}
      </Box>
      <Box title="E-mails enviados ao cliente e a você" hint="Cada envio fica registrado. Falhas podem ser reenviadas sem duplicar.">
        {outbox.length === 0 ? <p className="text-sm text-slate-500">Nenhum e-mail registrado para este cliente.</p> : (
          <>
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-slate-500"><tr><th className="pb-2">Quando</th><th className="pb-2">Destinatário</th><th className="pb-2">Assunto</th><th className="pb-2">Situação</th><th /></tr></thead>
              <tbody className="divide-y divide-hair">{outbox.slice(0, 30).map((o) => (
                <tr key={o.id}><td className="py-2 text-xs text-slate-500">{dt(o.sentAt ?? o.createdAt)}</td><td className="py-2">{o.toEmail}</td><td className="py-2">{o.subject}{o.lastError && <span className="block text-xs text-red-700">{o.lastError}</span>}</td>
                  <td className="py-2"><span className={cx("rounded-full px-2 py-0.5 text-xs font-medium", o.status === "ENVIADO" ? "bg-emerald-100 text-emerald-800" : o.status === "FALHOU" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900")}>{o.status === "ENVIADO" ? "Enviado" : o.status === "FALHOU" ? "Falhou" : "Pendente"}</span></td>
                  <td className="py-2 text-right">{o.status !== "ENVIADO" && <form action={A.retryMailsAction.bind(null, clientId, o.id)}><button className="text-xs text-brand-700 hover:underline">Reenviar</button></form>}</td></tr>
              ))}</tbody></table></div>
            {failed > 0 && <form action={A.retryMailsAction.bind(null, clientId, undefined)} className="mt-3"><button className="btn-secondary btn-sm">Reenviar todas as falhas da Central</button></form>}
          </>
        )}
      </Box>
    </>
  );
}
