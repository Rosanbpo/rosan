import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyHeader } from "@/components/portal-frame";
import { DashboardView, HistoricoView, HomeView, MensalidadesView, PendenciasView, ReunioesView, CompromissosView, PortalMenu, PortalShell, JornadaView, RelatoriosView, PORTAL_SECTIONS, type ViewCtx } from "@/components/portal-views";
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
  return (
    <div className="min-h-screen bg-[#f6f3ee] text-[#1b2540]">
      <div className="bg-amber-400 px-4 py-2 text-center text-sm font-medium text-amber-950" role="status">
        Modo de pré-visualização — é assim que {session.clients[0]!.name} vê o portal. Somente conferência: nenhuma ação é feita em nome do cliente.{" "}
        <Link href={`/clientes/${id}?aba=portal`} className="underline">Voltar ao Painel do Cliente</Link>
      </div>
      <header className="bg-[#071938] text-white"><div className="mx-auto max-w-6xl px-4 py-3 text-sm tracking-[0.2em] text-[#D2B37D]">ROSAN FINANÇAS</div></header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <PortalShell menu={<PortalMenu base={base} current={slug} />}>
          <CompanyHeader session={session} clientId={id} base={base} logoSrc={`/clientes/${id}/logo`} />
          <View {...ctx} />
        </PortalShell>
      </main>
    </div>
  );
}
