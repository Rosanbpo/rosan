import { requirePortal } from "../actions";

export const dynamic = "force-dynamic";

/** A moldura visual (topo, menu e conteúdo) fica em PortalFrame. Aqui só se garante a sessão. */
export default async function PortalArea({ children }: { children: React.ReactNode }) {
  await requirePortal();
  return <>{children}</>;
}
