import { MarketingHero } from "@/components/marketing-hero";
import { MarketingTabs } from "@/components/marketing-tabs";
import { BRAND_COLORS, MANUAL_SECTIONS } from "@/domain/brand-manual";
import { requireActor } from "@/server/context";

export const metadata = { title: "Manual da marca · Marketing" };

export default async function BrandManualPage() {
  const actor = await requireActor();
  return (
    <>
      <MarketingHero actor={actor} />
      <MarketingTabs active="manual" />
      <p className="mb-4 max-w-3xl text-sm text-slate-600">Manual oficial de identidade, marketing e comunicação da Rosan Finanças. Vale para artes, legendas, WhatsApp, e-mails e propostas.</p>

      <section aria-label="Paleta oficial" className="card mb-4 p-5">
        <h2 className="mb-3 text-sm font-semibold text-brand-900">Paleta oficial</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {BRAND_COLORS.map((c) => (
            <li key={c.hex} className="rounded-xl border border-hair p-3">
              <div className="h-14 rounded-lg ring-1 ring-black/10" style={{ backgroundColor: c.hex }} />
              <p className="mt-2 text-sm font-medium text-slate-800">{c.name}</p>
              <p className="text-xs text-slate-500">{c.hex}</p>
              <p className="mt-1 text-xs text-slate-600">{c.use}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {MANUAL_SECTIONS.map((s) => (
          <section key={s.title} className="card p-5">
            <h2 className="mb-2 text-sm font-semibold text-brand-900">{s.title}</h2>
            {s.intro && <p className="mb-2 text-sm text-slate-700">{s.intro}</p>}
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              {s.items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
