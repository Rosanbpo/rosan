import Link from "next/link";
import { notFound } from "next/navigation";
import { PortalChrome } from "@/components/portal-frame";
import { CompromissosView, DashboardView, HistoricoView, HomeView, JornadaView, MensalidadesView, PendenciasView, RelatoriosView, ReunioesView, PORTAL_SECTIONS, type ViewCtx } from "@/components/portal-views";
import { requireActor } from "@/server/context";
import { previewSession } from "@/server/services/portal-data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia do portal", robots: { index: false } };

/**
 * Prévia do Portal do Cliente: mesmas telas e mesma leitura de dados do cliente real,
 * mas somente para conferência. Nenhuma ação é executada em nome do cliente.
 */
export default async function PortalPreview({ params }: { params: Promise<{ id: string; secao?: string[] }> }) {
  const { id, secao } = await params;
  const slug = secao?.[0] ?? "";
  if (secao && secao.length > 1) notFound();
  if (!PORTAL_SECTIONS.some((s) => s.slug === slug)) notFound();
  const actor = await requireActor();
  const session = await previewSession(actor, id).catch(() => null);
  if (!session) notFound();
  const base = `/clientes/${id}/portal-previa`;
  const ctx: ViewCtx = { session, clientId: id, base, readOnly: true, fileHref: (rid) => `/clientes/${id}/relatorios/${rid}/arquivo` };
  const View = { "": HomeView, jornada: JornadaView, pendencias: PendenciasView, reunioes: ReunioesView, compromissos: CompromissosView, dashboard: DashboardView, relatorios: RelatoriosView, mensalidades: MensalidadesView, historico: HistoricoView }[slug]!;
  const banner = (
    <div className="bg-amber-400 px-4 py-2 text-center text-sm font-medium text-amber-950" role="status">
      Modo de pré-visualização: é assim que {session.clients[0]!.name} vê o portal. Somente conferência, nenhuma ação é feita em nome do cliente.{" "}
      <Link href={`/clientes/${id}?aba=portal`} className="underline">Voltar ao Painel do Cliente</Link>
    </div>
  );
  return (
    <PortalChrome session={session} clientId={id} base={base} current={slug} readOnly logoSrc={`/clientes/${id}/logo`} banner={banner}>
      <View {...ctx} />
    </PortalChrome>
  );
}
