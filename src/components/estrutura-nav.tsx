"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/ui";

export function EstruturaNav({ items }: { items: Array<{ slug: string; label: string }> }) {
  const path = usePathname();
  return (
    <nav aria-label="Submenus da Estrutura" className="mb-5 flex flex-wrap gap-2">
      {items.map((i) => {
        const href = i.slug ? `/estrutura/${i.slug}` : "/estrutura";
        const active = i.slug ? path === href || path.startsWith(`${href}/`) : path === "/estrutura";
        return (
          <Link key={i.slug} href={href} className={cx("rounded-full border px-3.5 py-1.5 text-sm font-medium transition", active ? "border-brand-700 bg-brand-700 text-white" : "border-hair bg-white text-slate-700 hover:border-brand-300")}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
