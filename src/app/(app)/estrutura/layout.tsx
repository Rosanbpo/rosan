import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { EstruturaNav } from "@/components/estrutura-nav";
import { SECTIONS } from "@/domain/inventory";
import { can } from "@/domain/permissions";
import { requireActor } from "@/server/context";

export default async function EstruturaLayout({ children }: { children: ReactNode }) {
  const actor = await requireActor();
  if (!can(actor, "templates.manage")) redirect("/biblioteca");
  return (
    <>
      <EstruturaNav items={SECTIONS.map((s) => ({ slug: s.slug, label: s.label }))} />
      {children}
    </>
  );
}
