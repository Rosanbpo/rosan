import Link from "next/link";
import type { ReactNode } from "react";
import type { PortalSession } from "@/server/services/portal-auth";
import { prisma } from "@/server/db";
import { PortalMenu, PortalShell } from "./portal-views";

/** Moldura das telas: seletor de empresa (quando há mais de uma) e menu. */
/** Identidade da empresa do cliente: logo (sem distorcer) ou iniciais quando não há logo. */
export async function CompanyHeader({ session, clientId, base, extra, logoSrc, greeting }: { session: PortalSession; clientId: string; base: string; extra?: string; logoSrc?: string; greeting?: string }) {
  const c = await prisma.client.findFirst({ where: { id: clientId, organizationId: session.user.organizationId }, select: { tradeName: true, logo: { select: { clientId: true } } } });
  if (!c) return null;
  const initials = c.tradeName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <div className="mb-5 flex items-center gap-4 rounded-2xl border border-[#D2B37D]/40 bg-white p-4">
      {c.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoSrc ?? `${base}/logo${extra ?? ""}`} alt={`Logo de ${c.tradeName}`} className="h-14 max-w-[9rem] object-contain" />
      ) : (
        <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-[#071938] text-lg font-semibold tracking-wide text-[#D2B37D]">{initials}</span>
      )}
      <div className="min-w-0"><p className="truncate text-lg font-semibold text-[#071938]">{greeting ? `Olá, ${greeting}` : c.tradeName}</p><p className="truncate text-sm text-slate-500">{greeting ? `${c.tradeName} · ` : ""}Portal do Cliente Rosan</p></div>
    </div>
  );
}

export function PortalFrame({ session, clientId, base, current, children }: { session: PortalSession; clientId: string; base: string; current: string; children: ReactNode }) {
  const multi = session.clients.length > 1;
  const extra = multi ? `?empresa=${clientId}` : "";
  return (
    <PortalShell menu={<PortalMenu base={base} current={current} extra={extra} />}>
      {multi && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">Empresa:</span>
          {session.clients.map((c) => <Link key={c.id} href={`${base}${current ? `/${current}` : ""}?empresa=${c.id}`} className={c.id === clientId ? "rounded-full bg-[#071938] px-3 py-1 text-white" : "rounded-full border border-[#071938]/30 px-3 py-1 text-[#071938]"}>{c.name}</Link>)}
        </div>
      )}
      <CompanyHeader session={session} clientId={clientId} base={base} extra={extra} greeting={session.user.name.split(" ")[0]} />
      {children}
    </PortalShell>
  );
}
