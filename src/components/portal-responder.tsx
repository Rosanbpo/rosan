"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { buildDocsMail, missingRequired, visibleQuestions, type AnswerMap } from "@/domain/client-requests";
import { informDocumentsAction, saveAnswerAction, submitAnswersAction } from "@/app/portal/actions";

/** Estruturas serializáveis vindas do servidor (portalRequests). */
export interface PQuestion { id: string; label: string; type: string; required: boolean; parentId: string | null; docOnYes: boolean; docLabel: string | null; answers: Array<{ round: number; body: string; status: string }> }
export interface PRequest { id: string; code: string; kind: string; title: string; description: string; orientation: string | null; status: string; amount: number | null; occurredOn: string | null; bank: string | null; questions: PQuestion[] }

const brl = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const day = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");
const STATUS_LABEL: Record<string, string> = { PUBLICADA: "Pendente", EM_ANALISE: "Em análise pela Rosan", CLIENTE_INFORMOU_ENVIO: "Cliente informou envio por e-mail", AGUARDANDO_CLIENTE: "Aguardando retorno do cliente", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" };
const STATUS_TONE: Record<string, string> = { PUBLICADA: "bg-amber-50 text-amber-900", AGUARDANDO_CLIENTE: "bg-amber-50 text-amber-900", EM_ANALISE: "bg-sky-50 text-sky-800", CLIENTE_INFORMOU_ENVIO: "bg-indigo-50 text-indigo-800", CONCLUIDA: "bg-emerald-50 text-emerald-800", CANCELADA: "bg-slate-100 text-slate-600" };
const canAnswer = (status: string) => status === "PUBLICADA" || status === "AGUARDANDO_CLIENTE";

const Chip = ({ status }: { status: string }) => <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_TONE[status] ?? "bg-slate-100 text-slate-700"}`}>{STATUS_LABEL[status] ?? status}</span>;

/** Respostas atuais: rascunho salvo, ou (quando já enviada) a última resposta enviada. */
function initial(r: PRequest): AnswerMap {
  const m: AnswerMap = new Map();
  for (const q of r.questions) {
    const draft = q.answers.find((a) => a.status === "RASCUNHO");
    const last = [...q.answers].reverse().find((a) => a.status === "ENVIADA");
    const v = draft?.body ?? last?.body;
    if (v !== undefined) m.set(q.id, v);
  }
  return m;
}

export function PortalResponder({ clientId, clientName, requests, readOnly }: { clientId: string; clientName: string; requests: PRequest[]; readOnly: boolean }) {
  const [answers, setAnswers] = useState<Map<string, string>>(() => new Map(requests.flatMap((r) => [...initial(r)])));
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [confirming, setConfirming] = useState(false);
  const [docSel, setDocSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ ok?: string; erro?: string } | null>(null);
  const [pending, start] = useTransition();
  const lastSaved = useRef<Map<string, string>>(new Map(answers));

  const valores = requests.filter((r) => r.kind === "VALOR");
  const infos = requests.filter((r) => r.kind === "INFORMACAO");
  const gerais = requests.filter((r) => r.kind === "GERAL");
  const askedDoc = (r: PRequest) => r.questions.some((q) => q.docOnYes && (answers.get(q.id) ?? "").toUpperCase() === "SIM");
  const docs = requests.filter((r) => r.kind === "DOCUMENTO" || (r.kind === "VALOR" && askedDoc(r) && r.status !== "PUBLICADA"));

  const answerable = [...valores, ...infos].filter((r) => canAnswer(r.status));
  const mapFor = (r: PRequest): AnswerMap => new Map(r.questions.flatMap((q) => (answers.has(q.id) ? [[q.id, answers.get(q.id)!] as [string, string]] : [])));
  const complete = (r: PRequest) => r.questions.length > 0 && missingRequired(r.questions, mapFor(r)).length === 0;
  const done = answerable.filter(complete);

  function set(r: PRequest, q: PQuestion, v: string, persist: boolean) {
    setAnswers((prev) => new Map(prev).set(q.id, v));
    if (!persist || readOnly) return;
    if ((lastSaved.current.get(q.id) ?? "") === v) return;
    lastSaved.current.set(q.id, v);
    setSaved("saving");
    saveAnswerAction(clientId, r.id, q.id, v).then((res) => setSaved(res.ok ? "saved" : "error"));
  }

  function send() {
    setConfirming(false);
    start(async () => {
      const res = await submitAnswersAction(clientId, done.map((r) => r.id));
      setMsg(res.ok ? { ok: res.message } : { erro: res.error });
      if (res.ok) window.location.reload();
    });
  }

  function declare() {
    const ids = [...docSel];
    start(async () => {
      const res = await informDocumentsAction(clientId, ids);
      setMsg(res.ok ? { ok: res.message } : { erro: res.error });
      if (res.ok) window.location.reload();
    });
  }

  const docItems = useMemo(() => docs.filter((d) => canAnswer(d.status)), [docs]);
  const picked = docItems.filter((d) => docSel.has(d.id));
  const mail = buildDocsMail(clientName, picked.map((d) => ({ label: d.title, code: d.code })));

  const field = (r: PRequest, q: PQuestion, label?: string) => {
    const editable = !readOnly && canAnswer(r.status);
    const v = answers.get(q.id) ?? "";
    const common = { disabled: !editable, "aria-label": label ?? q.label };
    if (q.type === "YES_NO")
      return (
        <select {...common} value={v} onChange={(e) => set(r, q, e.target.value, true)} className="input w-full min-w-[6rem]">
          <option value="">Selecione</option>
          <option value="SIM">Sim</option>
          <option value="NAO">Não</option>
        </select>
      );
    return <input {...common} type="text" value={v} maxLength={4000} onChange={(e) => set(r, q, e.target.value, false)} onBlur={(e) => set(r, q, e.target.value, true)} className="input w-full min-w-[10rem]" placeholder={editable ? "Escreva aqui" : ""} />;
  };

  // colunas da planilha: uma por pergunta distinta (na ordem em que aparecem)
  const columns: string[] = [];
  for (const r of valores) for (const q of r.questions) if (!columns.includes(q.label)) columns.push(q.label);
  const cell = (r: PRequest, label: string) => {
    const q = r.questions.find((x) => x.label === label);
    if (!q) return <span className="text-slate-300">—</span>;
    if (!visibleQuestions(r.questions, mapFor(r)).includes(q)) return <span className="text-slate-300">—</span>;
    return field(r, q);
  };

  const sendBlock = readOnly || answerable.length === 0 ? null : (
          
            <div className="space-y-2">
              {!confirming ? (
                <button type="button" className="btn-primary" disabled={pending || done.length === 0} onClick={() => setConfirming(true)}>Enviar todas as respostas</button>
              ) : (
                <div role="alertdialog" aria-label="Confirmar envio" className="rounded-2xl border border-[#D2B37D] bg-[#f6f3ee] p-4 text-sm">
                  <p className="font-medium text-[#071938]">Enviar {done.length} {done.length === 1 ? "resposta" : "respostas"} para a Rosan?</p>
                  {answerable.length > done.length && <p className="mt-1 text-slate-600">{answerable.length - done.length} {answerable.length - done.length === 1 ? "linha incompleta continua pendente" : "linhas incompletas continuam pendentes"}, com o que você já preencheu salvo.</p>}
                  <p className="mt-1 text-slate-600">Depois de enviadas, as respostas ficam em análise e não podem ser editadas.</p>
                  <div className="mt-3 flex gap-2"><button type="button" className="btn-primary btn-sm" disabled={pending} onClick={send}>Confirmar envio</button><button type="button" className="btn-secondary btn-sm" onClick={() => setConfirming(false)}>Voltar</button></div>
                </div>
              )}
              {done.length === 0 && <p className="text-xs text-slate-500">Preencha todos os campos obrigatórios de ao menos uma linha para enviar.</p>}
            </div>
  );

  const progress = `${done.length} de ${answerable.length} respostas preenchidas`;

  return (
    <div className="space-y-8">
      {msg?.ok && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{msg.ok}</p>}
      {msg?.erro && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{msg.erro}</p>}

      {valores.length > 0 && (
        <section aria-labelledby="g-valores" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="g-valores" className="text-lg font-semibold text-[#071938]">Valores a identificar</h2>
              <p className="text-sm text-slate-600">Responda em cada linha o que se refere a cada lançamento. O que você preencher fica salvo.</p>
            </div>
            {!readOnly && answerable.some((r) => r.kind === "VALOR") && <p className="text-sm font-medium text-[#071938]" aria-live="polite">{progress}{saved === "saving" ? " · salvando…" : saved === "saved" ? " · salvo" : saved === "error" ? " · não foi possível salvar" : ""}</p>}
          </div>

          <div className="hidden overflow-x-auto rounded-2xl border border-[#D2B37D]/40 bg-white md:block">
            <table className="w-full text-sm">
              <thead className="bg-[#f6f3ee] text-left text-xs text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Data</th><th className="px-3 py-2.5 font-medium">Valor</th><th className="px-3 py-2.5 font-medium">Banco</th>
                  {columns.map((c) => <th key={c} className="px-3 py-2.5 font-medium">{c}</th>)}
                  <th className="px-3 py-2.5 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {valores.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">{day(r.occurredOn)}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#071938]">{brl(r.amount)}</td>
                    <td className="px-3 py-3 text-slate-700">{r.bank ?? "—"}</td>
                    {columns.map((c) => <td key={c} className="px-3 py-2">{cell(r, c)}</td>)}
                    <td className="px-3 py-3"><Chip status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {valores.map((r) => (
              <li key={r.id} className="space-y-3 rounded-2xl border border-[#D2B37D]/40 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="text-base font-semibold text-[#071938]">{brl(r.amount)}</p><p className="text-xs text-slate-500">{day(r.occurredOn)} · {r.bank ?? "—"}</p></div>
                  <Chip status={r.status} />
                </div>
                {visibleQuestions(r.questions, mapFor(r)).map((q) => (
                  <label key={q.id} className="block text-sm"><span className="mb-1 block font-medium text-[#071938]">{q.label}</span>{field(r, q)}</label>
                ))}
              </li>
            ))}
          </ul>

          {sendBlock}
        </section>
      )}

      {docs.length > 0 && (
        <section aria-labelledby="g-docs" className="space-y-3">
          <div>
            <h2 id="g-docs" className="text-lg font-semibold text-[#071938]">Documentos solicitados</h2>
            <p className="text-sm text-slate-600">Marque os documentos que vai enviar. O portal não recebe arquivos: o envio é por e-mail, e você avisa aqui quando enviar.</p>
          </div>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-[#D2B37D]/40 bg-white">
            {docs.map((d) => {
              const open = canAnswer(d.status);
              return (
                <li key={d.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                  <input type="checkbox" id={`doc-${d.id}`} className="mt-1 h-4 w-4" disabled={!open || readOnly} checked={docSel.has(d.id)} onChange={(e) => setDocSel((p) => { const n = new Set(p); if (e.target.checked) n.add(d.id); else n.delete(d.id); return n; })} />
                  <label htmlFor={`doc-${d.id}`} className="min-w-0 flex-1 text-sm">
                    <span className="font-medium text-[#071938]">{d.title}</span> <span className="text-xs text-slate-500">{d.code}</span>
                    {d.orientation && <span className="mt-0.5 block text-slate-600">{d.orientation}</span>}
                  </label>
                  <Chip status={d.status} />
                </li>
              );
            })}
          </ul>
          {!readOnly && docItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {picked.length > 0 ? <a href={mail.href} className="btn-primary">Enviar documentos por e-mail</a> : <button type="button" className="btn-primary" disabled>Enviar documentos por e-mail</button>}
                <button type="button" className="btn-secondary" disabled={pending || picked.length === 0} onClick={declare}>Já enviei os documentos por e-mail</button>
              </div>
              <p className="text-xs text-slate-500">O botão abre uma mensagem pronta para {mail.to} com a lista dos documentos marcados. Anexe os arquivos antes de enviar: o portal não anexa nada por você.</p>
            </div>
          )}
        </section>
      )}

      {(infos.length > 0 || gerais.length > 0) && (
        <section aria-labelledby="g-info" className="space-y-3">
          <h2 id="g-info" className="text-lg font-semibold text-[#071938]">Informações adicionais</h2>
          <ul className="space-y-3">
            {infos.map((r) => (
              <li key={r.id} className="space-y-3 rounded-2xl border border-[#D2B37D]/40 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-[#071938]">{r.title}</p><p className="text-sm text-slate-600">{r.description}</p></div><Chip status={r.status} /></div>
                {visibleQuestions(r.questions, mapFor(r)).map((q) => (<label key={q.id} className="block text-sm"><span className="mb-1 block font-medium text-[#071938]">{q.label}</span>{field(r, q)}</label>))}
              </li>
            ))}
            {gerais.map((r) => (
              <li key={r.id} className="rounded-2xl border border-[#D2B37D]/40 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-[#071938]">{r.title}</p><p className="text-sm text-slate-600">{r.description}</p>{r.orientation && <p className="mt-1 text-sm text-slate-700"><span className="font-medium">O que fazer: </span>{r.orientation}</p>}</div><Chip status={r.status} /></div>
              </li>
            ))}
          </ul>
          {valores.length === 0 && sendBlock}
        </section>
      )}
    </div>
  );
}
