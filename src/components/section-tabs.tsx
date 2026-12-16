"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { cx } from "@/lib/ui";

export interface SectionDef {
  // `href` pode trazer ?aba=; `also` lista outras abas que acendem esta.
  tabs: { href: string; label: string; also?: string[] }[];
}

function parse(href: string) {
  const [path, qs = ""] = href.split("?");
  return { path, aba: new URLSearchParams(qs).get("aba") };
}

function Tabs({ sections }: { sections: SectionDef[] }) {
  const pathname = usePathname();
  const aba = useSearchParams().get("aba");
  const section = sections.find((s) => s.tabs.some((t) => parse(t.href).path === pathname));
  if (!section || section.tabs.length < 2) return null;
  // Aba ativa: mesmo caminho e mesma ?aba=; sem ?aba=, vale a primeira aba daquele caminho.
  const same = section.tabs.filter((t) => parse(t.href).path === pathname);
  const isActive = (t: SectionDef["tabs"][number]) => {
    const p = parse(t.href);
    if (p.path !== pathname) return false;
    if (aba) return p.aba === aba || !!t.also?.includes(aba);
    return t === same[0] || !p.aba;
  };
  return (
    <nav aria-label="Seções desta área" className="mb-5 flex flex-wrap gap-1.5">
      {section.tabs.map((t) => {
        const active = isActive(t);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cx("rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors", active ? "bg-brand-900 text-white" : "bg-white text-slate-600 hover:text-brand-900")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SectionTabs({ sections }: { sections: SectionDef[] }) {
  return (
    <Suspense fallback={null}>
      <Tabs sections={sections} />
    </Suspense>
  );
}
