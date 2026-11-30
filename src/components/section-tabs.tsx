"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/ui";

export interface SectionDef {
  tabs: { href: string; label: string }[];
}

export function SectionTabs({ sections }: { sections: SectionDef[] }) {
  const pathname = usePathname();
  const section = sections.find((s) => s.tabs.some((t) => t.href === pathname));
  if (!section || section.tabs.length < 2) return null;
  return (
    <nav aria-label="Seções desta área" className="mb-5 flex flex-wrap gap-1.5">
      {section.tabs.map((t) => {
        const active = t.href === pathname;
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
