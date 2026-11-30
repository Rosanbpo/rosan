import { PortalFrame } from "@/components/portal-frame";
import { MensalidadesView } from "@/components/portal-views";
import { portalViewCtx } from "@/server/portal-ctx";
import { requirePortal } from "../../actions";

export const metadata = { title: "Mensalidades" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePortal();
  const ctx = portalViewCtx(s, await searchParams);
  return (
    <PortalFrame session={s} clientId={ctx.clientId} base={ctx.base} current="mensalidades">
      <MensalidadesView {...ctx} />
    </PortalFrame>
  );
}
