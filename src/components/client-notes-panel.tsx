import Link from "next/link";
import { CalendarDays, Pencil, Plus } from "lucide-react";
import { deleteClientNoteAction } from "@/app/actions/client-notes";
import { NOTE_TONE, toneOf } from "@/domain/client-note-tone";
import { fmtDate, fmtLocalDate } from "@/lib/format";
import { ConfirmAction } from "./confirm-action";
import { PopDocument } from "./pop-document";
import { PostItFrame } from "./post-it-frame";
import { NOTE_PROSE } from "./rich-note-editor";
import { isHtmlNote, noteToText } from "@/lib/note-html";
import { sanitizeNoteHtml } from "@/server/note-sanitize";
import { EmptyState } from "./ui/layout";

export interface ClientNoteRow {
  id: string;
  title: string;
  content: string;
  meetingDateLocal: string | null;
  participants: string | null;
  tone?: string | null;
  pinned?: boolean;
  updatedAt: Date;
  author: { name: string } | null;
}

/** Lista de particularidades ou atas de um cliente. Cada item abre como documento. */
export function ClientNotesPanel({
  clientId,
  kind,
  rows,
  canDelete,
}: {
  clientId: string;
  kind: "PARTICULARIDADE" | "ATA";
  rows: ClientNoteRow[];
  canDelete: boolean;
}) {
  const ata = kind === "ATA";
  if (!ata) return <ObservationBoard clientId={clientId} rows={rows} canDelete={canDelete} />;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          {ata ? "Registro das reuniões com o cliente: pauta, decisões e próximos passos." : "O que é diferente neste cliente: combinados, preferências, exceções e cuidados."}
        </p>
        <Link href={`/clientes/${clientId}/notas/nova?tipo=${ata ? "ata" : "particularidade"}`} className="btn-primary">
          <Plus aria-hidden className="h-4 w-4" /> {ata ? "Nova ata" : "Nova particularidade"}
        </Link>
      </div>
      {rows.length === 0 ? (
        <EmptyState title={ata ? "Nenhuma ata registrada" : "Nenhuma particularidade registrada"} description={ata ? "Registre a primeira reunião com este cliente." : "Anote o que a equipe precisa saber para atender este cliente."} />
      ) : (
        <ul className="space-y-3">
          {rows.map((n, i) => (
            <li key={n.id} className="card">
              <details open={i === 0}>
                <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3">
                  <span className="font-medium text-slate-900">{n.title}</span>
                  {ata && n.meetingDateLocal && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <CalendarDays aria-hidden className="h-3.5 w-3.5" /> {fmtLocalDate(n.meetingDateLocal)}
                    </span>
                  )}
                  <span className="ml-auto text-xs text-slate-400">
                    {n.author?.name ? `${n.author.name} · ` : ""}atualizado em {fmtDate(n.updatedAt)}
                  </span>
                </summary>
                <div className="space-y-4 border-t border-slate-100 px-5 py-4">
                  {n.participants && (
                    <p className="text-xs text-slate-500">
                      <strong className="font-semibold">Participantes:</strong> {n.participants}
                    </p>
                  )}
                  <PopDocument content={n.content} />
                  <div className="flex gap-2">
                    <Link href={`/clientes/${clientId}/notas/${n.id}/editar`} className="btn-secondary">
                      <Pencil aria-hidden className="h-4 w-4" /> Editar
                    </Link>
                    {canDelete && (
                      <ConfirmAction action={deleteClientNoteAction.bind(null, clientId, n.id)} label="Remover" confirm="Remover este registro? Não dá para desfazer." />
                    )}
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Cores de post-it por tipo de destaque (o "Informação" é o amarelo clássico). */
export const POSTIT: Record<string, string> = {
  ATENCAO: "bg-orange-200 border-orange-300",
  COMBINADO: "bg-sky-200 border-sky-300",
  PREFERENCIA: "bg-violet-200 border-violet-300",
  PROIBIDO: "bg-rose-200 border-rose-300",
  DICA: "bg-emerald-200 border-emerald-300",
  INFO: "bg-yellow-200 border-yellow-300",
};
const TILT = ["-rotate-1", "rotate-1", "rotate-0", "-rotate-[0.5deg]", "rotate-[0.5deg]"];

/** Texto da observação: formatado (HTML limpo) ou, nas antigas, no formato de texto simples. */
export function NoteContent({ content }: { content: string }) {
  if (!isHtmlNote(content)) return <PopDocument content={content} />;
  return <div className={NOTE_PROSE} dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(content) }} />;
}

/** Post-it de uma observação. Clicar abre a observação completa. */
export function PostIt({ n, i = 0, compact, actions, meta }: { n: { title: string; content: string; tone?: string | null; pinned?: boolean }; i?: number; compact?: boolean; actions?: React.ReactNode; meta?: string }) {
  const t = NOTE_TONE[toneOf(n.tone)];
  const text = noteToText(n.content);
  const same = text.replace(/^[#>*\-\s]+/, "").trim().startsWith(n.title.replace(/…$/, ""));
  return (
    <PostItFrame
      className={`${POSTIT[toneOf(n.tone)]} ${compact ? "" : TILT[i % TILT.length]}`}
      pinned={n.pinned}
      label={`${t.emoji} ${t.label}`}
      title={n.title}
      meta={meta}
      actions={actions}
      preview={
        <>
          {!same && <h3 className="text-[15px] font-semibold leading-snug text-slate-900">{n.title}</h3>}
          <div className={`mt-1 max-h-40 overflow-hidden text-[15px] text-slate-900 ${compact ? "max-h-28" : ""}`}><NoteContent content={n.content} /></div>
        </>
      }
      full={<NoteContent content={n.content} />}
    />
  );
}

/** Post-its das observações do cliente, fixados no topo. */
function ObservationBoard({ clientId, rows, canDelete }: { clientId: string; rows: ClientNoteRow[]; canDelete: boolean }) {
  if (rows.length === 0) return <EmptyState title="Nenhum post-it ainda" description="Escreva no bloco de notas acima e salve. As observações fixadas (📌) aparecem no Resumo do cliente." />;
  return (
    <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((n, i) => (
        <PostIt
          key={n.id}
          n={n}
          i={i}
          meta={`${n.author?.name ? `${n.author.name} · ` : ""}${fmtDate(n.updatedAt)}`}
          actions={
            <>
              <Link href={`/clientes/${clientId}/notas/${n.id}/editar`} className="btn-secondary btn-sm"><Pencil aria-hidden className="h-3.5 w-3.5" /> Editar</Link>
              {canDelete && <ConfirmAction action={deleteClientNoteAction.bind(null, clientId, n.id)} label="Remover" className="btn-ghost btn-sm" confirm="Remover este post-it?" />}
            </>
          }
        />
      ))}
    </ul>
  );
}
