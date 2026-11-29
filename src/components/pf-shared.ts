import type { getPfJourney } from "@/server/services/pf-journey";

export type PfView = NonNullable<Awaited<ReturnType<typeof getPfJourney>>>;
export const br = (iso: string | null) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—";
export const brShort = (iso: string | null) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—";
