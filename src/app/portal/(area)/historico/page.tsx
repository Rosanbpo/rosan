import { PortalFrame } from "@/components/portal-frame";
import { HistoricoView } from "@/components/portal-views";
import { portalViewCtx } from "@/server/portal-ctx";
import { requirePortal } from "../../actions";

export const metadata = { title: "Histórico" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePortal();
  const ctx = portalViewCtx(s, await searchParams);
  return (
    <PortalFrame session={s} clientId={ctx.clientId} base={ctx.base} current="historico">
      <HistoricoView {...ctx} />
    </PortalFrame>
  );
}
