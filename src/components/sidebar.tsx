"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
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
  Clock,
  Timer,
  NotebookText,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { cx } from "@/lib/ui";

const ICONS = {
  painel: BarChart3,
  inicio: Home,
  hoje: Clock,
  foco: Timer,
  resumo: NotebookText,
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
  /** Sem grupo = item principal, sempre visível. Com grupo = fica em uma seção recolhível. */
  group?: string;
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  badge?: number;
  match?: string[];
}

const isActive = (item: NavItem, pathname: string) => [item.href, ...(item.match ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));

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
  const [sheet, setSheet] = useState(false);
  const [mini, setMini] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Lembra se o menu estava recolhido (só neste navegador) e informa o conteúdo para ajustar a margem.
  useEffect(() => {
    try {
      setMini(localStorage.getItem("rosan.sidebar") === "mini");
    } catch {
      /* sem armazenamento: segue expandido */
    }
  }, []);
  useEffect(() => {
    document.documentElement.dataset.sb = mini ? "mini" : "full";
  }, [mini]);
  const toggleMini = () => {
    const next = !mini;
    setMini(next);
    try {
      localStorage.setItem("rosan.sidebar", next ? "mini" : "full");
    } catch {
      /* ignora */
    }
  };

  const main = items.filter((i) => !i.group);
  const groups = [...new Set(items.filter((i) => i.group).map((i) => i.group as string))];

  const link = (item: NavItem, compact: boolean) => {
    const Icon = ICONS[item.icon];
    const active = isActive(item, pathname);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setSheet(false)}
        aria-current={active ? "page" : undefined}
        title={compact ? item.label : undefined}
        className={cx(
          "relative flex items-center gap-3 rounded-full py-2.5 text-[14px] transition-colors",
          compact ? "justify-center px-0" : "px-4",
          active ? "bg-gold font-semibold text-brand-900 shadow-md shadow-black/20" : "text-brand-100 hover:bg-white/10 hover:text-white",
        )}
      >
        <Icon aria-hidden className="h-5 w-5 shrink-0" strokeWidth={1.6} />
        {!compact && <span className="flex-1 truncate">{item.label}</span>}
        {!!item.badge && (
          <span className={cx("rounded-full bg-red-500 px-1.5 text-xs font-medium text-white", compact && "absolute top-0.5 right-1 px-1 text-[10px]")} aria-label={`${item.badge} itens`}>
            {item.badge}
          </span>
        )}
      </Link>
    );
  };

  const nav = (compact: boolean) => (
    <nav aria-label="Menu principal" className="flex flex-1 flex-col gap-1 px-3 pt-4 pb-3">
      {main.map((i) => link(i, compact))}
      {groups.map((g) => {
        const list = items.filter((i) => i.group === g);
        const hasActive = list.some((i) => isActive(i, pathname));
        const open = compact || hasActive || openGroups[g];
        return (
          <div key={g} className={cx("mt-1.5 border-t border-white/10 pt-1.5", compact && "mt-1 pt-1")}>
            {!compact && (
              <button
                type="button"
                onClick={() => setOpenGroups((o) => ({ ...o, [g]: !o[g] }))}
                aria-expanded={open}
                className="flex w-full items-center justify-between rounded-full px-3.5 py-2 text-[12.5px] text-brand-200 hover:bg-white/10"
              >
                {g}
                <ChevronDown aria-hidden className={cx("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
              </button>
            )}
            {open && <div className="flex flex-col gap-0.5">{list.map((i) => link(i, compact))}</div>}
          </div>
        );
      })}
    </nav>
  );

  const user = (compact: boolean) => (
    <div className="mx-3 mb-3 rounded-3xl bg-white/[0.07] px-3.5 py-3">
      <div className={cx("flex items-center gap-3", compact && "justify-center")}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-xs font-semibold text-brand-900">{userName.split(/\s+/).filter(Boolean).slice(0, 1).map((w) => w[0]!.toUpperCase())}</span>
        {!compact && (
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-white">{userName}</p>
            <p className="text-xs text-brand-200">{roleLabel}</p>
          </div>
        )}
      </div>
      {!compact && <div className="mt-2">{footer}</div>}
    </div>
  );

  const brand = (compact: boolean) => (
    <div className={cx("relative flex flex-col items-center border-b border-gold/25 px-4 pt-6 pb-5", compact && "pt-12")}>
      <Image src="/logo-transparente.png" alt={appName} width={790} height={703} priority className={cx("h-auto", compact ? "w-11" : "w-36")} />
      <button type="button" onClick={toggleMini} aria-label={compact ? "Expandir o menu" : "Recolher o menu"} title={compact ? "Expandir o menu" : "Recolher o menu"} className={cx("absolute hidden h-8 w-8 items-center justify-center rounded-full bg-white/10 text-brand-100 hover:bg-white/20 lg:flex", compact ? "top-3 left-1/2 -translate-x-1/2" : "top-3 right-3")}>
        {compact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
      </button>
    </div>
  );

  // Barra inferior no celular: os 4 acessos mais usados + o menu completo.
  const tabs = main.slice(0, 4);

  return (
    <>
      <aside className={cx("fixed top-4 bottom-4 left-4 z-30 hidden flex-col overflow-y-auto rounded-[30px] bg-gradient-to-b from-brand-900 to-brand-600 shadow-xl shadow-brand-900/20 transition-[width] duration-200 lg:flex", mini ? "w-[76px]" : "w-60")}>
        {brand(mini)}
        {nav(mini)}
        {user(mini)}
      </aside>

      <div className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-between rounded-full bg-brand-900 p-1.5 shadow-lg lg:hidden" role="navigation" aria-label="Navegação rápida">
        {tabs.map((t) => {
          const Icon = ICONS[t.icon];
          const active = isActive(t, pathname);
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cx("flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[11px]", active ? "bg-gold/90 font-medium text-brand-900" : "text-brand-100/90")}>
              <Icon aria-hidden className="h-5 w-5" strokeWidth={1.7} />
              {t.label.split(",")[0]}
            </Link>
          );
        })}
        <button type="button" onClick={() => setSheet(true)} aria-label="Abrir menu completo" aria-expanded={sheet} aria-controls="mobile-menu" className="flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[11px] text-brand-100/90">
          <Menu aria-hidden className="h-5 w-5" strokeWidth={1.7} />
          Menu
        </button>
      </div>

      {sheet && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" id="mobile-menu">
          <div className="absolute inset-0 bg-brand-900/45" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col overflow-y-auto rounded-t-[30px] bg-brand-900 pb-4 shadow-xl">
            <div className="flex items-center justify-between pr-3">
              {brand(false)}
              <button type="button" className="icon-btn text-brand-100 hover:bg-white/10" onClick={() => setSheet(false)} aria-label="Fechar menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Menu completo" className="grid gap-0.5 px-3 pb-2">
              {[...main, ...items.filter((i) => i.group)].map((i) => link(i, false))}
            </nav>
            {user(false)}
          </div>
        </div>
      )}
    </>
  );
}
