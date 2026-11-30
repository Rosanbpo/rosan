import Link from "next/link";
import type { ReactNode } from "react";
import { Bell } from "lucide-react";
import { portalLogoutAction } from "@/app/portal/actions";
import { prisma } from "@/server/db";
import type { PortalSession } from "@/server/services/portal-auth";
import { PortalMenu } from "./portal-views";

/** Identidade da empresa do cliente: logo (sem distorcer) ou iniciais quando não há logo. */
export async function CompanyMark({ session, clientId, base, extra, logoSrc }: { session: PortalSession; clientId: string; base: string; extra?: string; logoSrc?: string }) {
  const c = await prisma.client.findFirst({ where: { id: clientId, organizationId: session.user.organizationId }, select: { tradeName: true, logo: { select: { clientId: true } } } });
  if (!c) return null;
  const initials = c.tradeName.split(/\s+/).filter(Boolean).slice(0, 1).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <div className="flex min-w-0 items-center gap-3">
      {c.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoSrc ?? `${base}/logo${extra ?? ""}`} alt={`Logo de ${c.tradeName}`} className="h-10 max-w-[7rem] rounded-lg bg-[#f4eee2] object-contain p-1" />
      ) : (
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#f4eee2] text-lg font-semibold text-[#071938]">{initials}</span>
      )}
      <div className="min-w-0 leading-tight"><p className="truncate text-sm font-semibold text-white">{c.tradeName}</p><p className="text-[10px] tracking-[0.18em] text-[#D2B37D]">PORTAL DO CLIENTE</p></div>
    </div>
  );
}

/** Moldura de todas as telas: topo navy, menu lateral claro (barra inferior no celular) e conteúdo central. */
export function PortalChrome({ session, clientId, base, current, extra, logoSrc, readOnly, banner, children }: { session: PortalSession; clientId: string; base: string; current: string; extra?: string; logoSrc?: string; readOnly?: boolean; banner?: ReactNode; children: ReactNode }) {
  const multi = session.clients.length > 1;
  const initial = session.user.name.trim()[0]?.toUpperCase() ?? "?";
  const q = (id: string) => `${base}${current ? `/${current}` : ""}?empresa=${id}`;
  return (
    <div className="min-h-screen bg-[#f6f6f4] text-[#1b2540]">
      {banner}
      <header className="bg-[#0d2147]">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
          <CompanyMark session={session} clientId={clientId} base={base} extra={extra} logoSrc={logoSrc} />
          <div className="flex items-center gap-2">
            <Link href={`${base}/historico${extra ?? ""}`} aria-label="Notificações" className="rounded-full p-2 text-white/80 hover:bg-white/10"><Bell aria-hidden className="h-[18px] w-[18px]" /></Link>
            <details className="relative">
              <summary aria-label="Perfil" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full bg-[#f4eee2] text-sm font-semibold text-[#071938]">{readOnly ? "·" : initial}</summary>
              <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-[#e8e6e1] bg-white p-3 text-sm shadow-sm">
                <p className="truncate font-medium text-[#071938]">{readOnly ? "Pré-visualização" : session.user.name}</p>
                {!readOnly && <p className="truncate text-xs text-slate-500">{session.user.email}</p>}
                {!readOnly && <form action={portalLogoutAction} className="mt-3 border-t border-[#eeece7] pt-2"><button className="w-full rounded-lg px-2 py-1.5 text-left text-[#071938] hover:bg-[#f3f2ee]">Sair</button></form>}
              </div>
            </details>
          </div>
        </div>
      </header>
      <div className="md:flex">
        <PortalMenu base={base} current={current} extra={extra} />
        <main className="min-w-0 flex-1 px-4 pb-24 pt-6 md:px-10 md:pb-10 md:pt-8">
          <div className="mx-auto max-w-3xl">
            {multi && (
              <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-slate-500">Empresa:</span>
                {session.clients.map((c) => <Link key={c.id} href={q(c.id)} className={c.id === clientId ? "rounded-full bg-[#0d2147] px-3 py-1 text-white" : "rounded-full border border-[#0d2147]/25 px-3 py-1 text-[#0d2147]"}>{c.name}</Link>)}
              </div>
            )}
            {children}
            <p className="mt-10 text-center text-xs text-slate-400">Um espaço exclusivo para acompanhar sua empresa com a Rosan.</p>
          </div>
        </main>
      </div>
    </div>
  );
}

/** Mantida para as páginas do portal real: só entrega os dados à moldura. */
export function PortalFrame({ session, clientId, base, current, children }: { session: PortalSession; clientId: string; base: string; current: string; children: ReactNode }) {
  const extra = session.clients.length > 1 ? `?empresa=${clientId}` : "";
  return <PortalChrome session={session} clientId={clientId} base={base} current={current} extra={extra}>{children}</PortalChrome>;
}
