"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, ChevronRight, Menu, Plus, RefreshCw, Search } from "lucide-react";
import { cx } from "@/lib/ui";

export interface NavGroup { title: string; items: Array<{ slug: string; label: string; count?: number }> }

const hrefOf = (slug: string) => (slug ? `/estrutura/${slug}` : "/estrutura");
const isActive = (path: string, slug: string) => (slug ? path === hrefOf(slug) || path.startsWith(`${hrefOf(slug)}/`) : path === "/estrutura");

function Links({ groups, path }: { groups: NavGroup[]; path: string }) {
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-3 text-[11px] font-medium text-slate-400">{g.title}</p>
          <ul className="mt-1.5 space-y-0.5">
            {g.items.map((i) => {
              const on = isActive(path, i.slug);
              return (
                <li key={i.slug}>
                  <Link href={hrefOf(i.slug)} aria-current={on ? "page" : undefined} className={cx("flex items-center justify-between rounded-lg px-3 py-1.5 text-sm transition", on ? "bg-brand-50 font-medium text-brand-900" : "text-slate-600 hover:bg-slate-50 hover:text-brand-900")}>
                    <span className="truncate">{i.label}</span>
                    {i.count !== undefined && i.count > 0 && <span className={cx("ml-2 text-xs tabular-nums", on ? "text-brand-700" : "text-slate-400")}>{i.count}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function EstruturaSideNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const current = groups.flatMap((g) => g.items).find((i) => isActive(path, i.slug));
  return (
    <>
      <details className="card mb-4 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-sm font-medium text-brand-900"><Menu className="h-4 w-4" aria-hidden />{current?.label ?? "Estrutura"}<span className="ml-auto text-xs font-normal text-slate-400">Seções</span></summary>
        <div className="border-t border-hair p-3"><Links groups={groups} path={path} /></div>
      </details>
      <aside className="hidden lg:block">
        <nav aria-label="Seções da Estrutura" className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto pb-6 pr-1"><Links groups={groups} path={path} /></nav>
      </aside>
    </>
  );
}

export interface Alert { label: string; count: number; href: string }

export function EstruturaTopbar({ alerts, survey }: { alerts: Alert[]; survey: (fd: FormData) => void | Promise<void> }) {
  const path = usePathname();
  const q = useSearchParams().get("q") ?? "";
  const total = alerts.reduce((n, a) => n + a.count, 0);
  const from = path.startsWith("/estrutura") ? path : "/estrutura";
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <form action="/estrutura/busca" role="search" className="relative min-w-[12rem] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input name="q" key={path === "/estrutura/busca" ? q : "s"} defaultValue={path === "/estrutura/busca" ? q : ""} placeholder="Buscar em toda a Estrutura" aria-label="Buscar em toda a Estrutura" className="input w-full pl-9 text-sm" />
      </form>
      <details className="relative">
        <summary className="btn-secondary btn-sm relative flex cursor-pointer list-none items-center gap-1.5" aria-label={`Avisos: ${total}`}>
          <Bell className="h-4 w-4" aria-hidden />
          {total > 0 && <span className="rounded-full bg-brand-700 px-1.5 text-[11px] leading-5 text-white tabular-nums">{total}</span>}
        </summary>
        <div className="card absolute right-0 z-20 mt-2 w-72 p-2 shadow-lg">
          {total === 0 ? <p className="p-3 text-sm text-slate-500">Nada pedindo sua atenção agora.</p> : (
            <ul>{alerts.filter((a) => a.count > 0).map((a) => <li key={a.label}><Link href={a.href} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><span>{a.label}</span><span className="text-xs font-medium tabular-nums text-brand-800">{a.count}</span></Link></li>)}</ul>
          )}
        </div>
      </details>
      <Link href="/estrutura/documentos?novo=1#novo" className="btn-secondary btn-sm flex items-center gap-1.5"><Plus className="h-4 w-4" aria-hidden />Novo documento</Link>
      <form action={survey}>
        <input type="hidden" name="voltar" value={from} />
        <button className="btn-primary btn-sm flex items-center gap-1.5"><RefreshCw className="h-4 w-4" aria-hidden />Atualizar levantamento</button>
      </form>
    </div>
  );
}

export function EstruturaCrumbs({ labels }: { labels: Record<string, string> }) {
  const path = usePathname();
  const parts = path.split("/").filter(Boolean).slice(1);
  if (parts.length === 0) return null;
  const crumbs: Array<{ href?: string; label: string }> = [{ href: "/estrutura", label: "Estrutura" }];
  const first = parts[0]!;
  if (first === "item") crumbs.push({ href: "/estrutura/auditoria", label: "Auditoria e validação" }, { label: "Item" });
  else if (first === "busca") crumbs.push({ label: "Busca" });
  else {
    crumbs.push({ href: parts.length > 1 ? `/estrutura/${first}` : undefined, label: labels[first] ?? first });
    if (parts[1]) crumbs.push({ label: first === "areas" ? safeDecode(parts[1]) : "Detalhe" });
  }
  return (
    <nav aria-label="Você está em" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-slate-500">
      {crumbs.map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3 w-3" aria-hidden />}
          {c.href ? <Link href={c.href} className="hover:text-brand-800 hover:underline">{c.label}</Link> : <span className="font-medium text-slate-700">{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}

function safeDecode(s: string) { try { return decodeURIComponent(s); } catch { return s; } }
