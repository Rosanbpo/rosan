import { INTAKE_FINAL, INTAKE_TITLE } from "@/domain/pf-intake";
import { getPublicIntake } from "@/server/services/pf-intake";
import { IntakeForm } from "./intake-form";

export const metadata = {
  title: "Formulário de início — Rosan Finanças",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const MSG = {
  invalid: "Este link não é válido. Peça um novo link para a Rosan Finanças.",
  revoked:
    "Este link foi substituído ou cancelado. Peça um novo link para a Rosan Finanças.",
  expired:
    "Este link expirou. Peça um novo link para a Rosan Finanças; suas respostas salvas serão mantidas.",
} as const;

export default async function InicioPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const st = await getPublicIntake(token);
  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-8">
      <p className="text-sm font-semibold text-brand-700">Rosan Finanças</p>
      {st.kind === "invalid" ||
      st.kind === "revoked" ||
      st.kind === "expired" ? (
        <p className="mt-6 rounded-xl border border-hair bg-white p-5 text-sm text-slate-600">
          {MSG[st.kind]}
        </p>
      ) : st.kind === "done" ? (
        <div className="mt-6 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <h1 className="text-lg font-semibold">Formulário enviado</h1>
          {INTAKE_FINAL.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      ) : (
        <>
          <h1 className="mt-2 text-2xl font-bold text-brand-900">
            {INTAKE_TITLE}
          </h1>
          <IntakeForm
            token={token}
            initial={st.answers}
            firstName={st.firstName}
          />
        </>
      )}
    </main>
  );
}
