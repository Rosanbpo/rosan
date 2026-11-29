"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3,
  PieChart,
  Compass,
  Home,
  Inbox,
  Users,
  KeyRound,
  BookOpen,
  Briefcase,
  CalendarClock,
  ClipboardList,
  Calculator,
  FileText,
  FileSignature,
  FileCheck2,
  Workflow,
  Radar,
  Gauge,
  FolderKanban,
  Hourglass,
  LineChart,
  UserMinus,
  CalendarDays,
  Library,
  Flag,
  SlidersHorizontal,
  Megaphone,
  Menu,
  Repeat,
  Settings,
  Target,
  UserCircle,
  X,
} from "lucide-react";
import { cx } from "@/lib/ui";

const ICONS = {
  painel: BarChart3,
  inicio: Home,
  marketing: Megaphone,
  avulsas: Inbox,
  equipe: Users,
  cofre: KeyRound,
  operacao: CalendarClock,
  tarefas: ClipboardList,
  pendencias: Hourglass,
  clientes: Briefcase,
  rotinas: Repeat,
  config: Settings,
  conta: UserCircle,
  carteira: LineChart,
  crm: Target,
  comercial: PieChart,
  pops: BookOpen,
  cultura: Compass,
  projetos: FolderKanban,
  propostas: FileText,
  precificacao: Calculator,
  contratos: FileSignature,
  documentos: FileCheck2,
  esteiras: Workflow,
  central: Radar,
  executivo: Gauge,
  relatorios: BarChart3,
  churn: UserMinus,
  agenda: CalendarDays,
  biblioteca: Library,
  metas: Flag,
  simulador: SlidersHorizontal,
};

export interface NavItem {
  group?: string;
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  badge?: number;
  match?: string[];
}

export function Sidebar({
  items,
  appName,
  orgName: _orgName,
  userName,
  roleLabel,
  footer,
}: {
  items: NavItem[];
  appName: string;
  orgName: string;
  userName: string;
  roleLabel: string;
  footer: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav aria-label="Menu principal" className="flex flex-1 flex-col gap-px px-2.5 pb-3">
      {items.map((item, idx) => {
        const Icon = ICONS[item.icon];
        const active = [item.href, ...(item.match ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
        const heading = item.group && item.group !== items[idx - 1]?.group ? item.group : null;
        return (
          <div key={item.href} className="flex flex-col">
            {heading && <p className="mt-3 mb-0.5 px-2.5 text-[10px] font-semibold tracking-[0.08em] text-brand-200 uppercase">{heading}</p>}
            <Link
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "group relative flex items-center gap-2.5 rounded-full px-3.5 py-[7px] text-[13px] transition-colors",
                active ? "bg-gold/90 font-medium text-brand-900" : "text-brand-100 hover:bg-white/[0.07] hover:text-white",
              )}
            >
              <Icon aria-hidden className={cx("h-[15px] w-[15px] shrink-0", active ? "text-brand-900" : "text-brand-200 group-hover:text-white")} strokeWidth={1.75} />
              <span className="flex-1">{item.label}</span>
              {!!item.badge && (
                <span className="rounded-full bg-red-500/90 px-1.5 text-xs font-medium text-white" aria-label={`${item.badge} itens`}>
                  {item.badge}
                </span>
              )}
            </Link>
          </div>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex flex-col items-center px-6 pt-3 pb-2">
      <Image src="/logo.png" alt={appName} width={620} height={530} priority className="h-auto w-20" />
    </div>
  );

  const user = (
    <div className="border-t border-white/10 px-5 py-3">
      <p className="truncate text-sm font-medium text-white">{userName}</p>
      <p className="text-xs text-slate-400">{roleLabel}</p>
      <div className="mt-2">{footer}</div>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between bg-brand-900 px-4 py-3 text-white lg:hidden">
        <span className="text-sm font-semibold tracking-wide text-brand-200">{appName}</span>
        <button
          type="button"
          className="btn text-slate-200 hover:bg-white/10"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" id="mobile-menu">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col overflow-y-auto bg-brand-900 shadow-xl">
            <div className="flex items-start justify-between pr-3">
              {brand}
              <button type="button" className="btn mt-3 text-slate-200 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Fechar menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            {user}
          </div>
        </div>
      )}

      <aside className="fixed inset-y-3 left-3 hidden w-60 flex-col overflow-y-auto rounded-[28px] bg-brand-900 lg:flex">
        {brand}
        {nav}
        {user}
      </aside>
    </>
  );
}
