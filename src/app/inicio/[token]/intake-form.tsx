"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  INTAKE_FINAL,
  INTAKE_INTRO,
  INTAKE_SECTIONS,
  type IntakeAnswers,
} from "@/domain/pf-intake";

type Save = "idle" | "saving" | "saved" | "error";

export function IntakeForm({
  token,
  initial,
  firstName,
}: {
  token: string;
  initial: IntakeAnswers;
  firstName: string;
}) {
  const [answers, setAnswers] = useState<IntakeAnswers>(initial);
  const [step, setStep] = useState(-1); // -1 = apresentação
  const [save, setSave] = useState<Save>("idle");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dirty = useRef<Set<string>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const total = INTAKE_SECTIONS.length;

  const flush = useCallback(async () => {
    if (inflight.current || dirty.current.size === 0) return true;
    inflight.current = true;
    const ids = [...dirty.current];
    const payload: Record<string, unknown> = {};
    for (const id of ids) payload[id] = answersRef.current[id] ?? "";
    setSave("saving");
    try {
      const r = await fetch(`/api/inicio/${token}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      const j = await r.json().catch(() => ({ ok: false }));
      if (!r.ok || !j.ok) throw new Error(j.error ?? "falha");
      for (const id of ids)
        if (
          JSON.stringify(answersRef.current[id] ?? "") ===
          JSON.stringify(payload[id])
        )
          dirty.current.delete(id);
      setSave(dirty.current.size ? "saving" : "saved");
      setErr(null);
      return true;
    } catch {
      setSave("error");
      return false;
    } finally {
      inflight.current = false;
    }
  }, [token]);

  // Nova tentativa automática enquanto houver algo sem salvar.
  useEffect(() => {
    const t = setInterval(() => {
      if (dirty.current.size) void flush();
    }, 5000);
    return () => clearInterval(t);
  }, [flush]);

  // Aviso ao sair com alterações ainda não salvas.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty.current.size) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  function set(id: string, v: string | string[]) {
    setAnswers((a) => ({ ...a, [id]: v }));
    dirty.current.add(id);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }

  async function go(n: number) {
    if (timer.current) clearTimeout(timer.current);
    await flush();
    setStep(n);
    window.scrollTo({ top: 0 });
  }

  async function finish() {
    if (timer.current) clearTimeout(timer.current);
    setErr(null);
    const ok = await flush();
    if (!ok) {
      setErr(
        "Não conseguimos salvar agora. Verifique sua conexão e tente de novo. Suas respostas não foram perdidas.",
      );
      return;
    }
    try {
      const r = await fetch(`/api/inicio/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const j = await r.json().catch(() => ({ ok: false }));
      if (!r.ok || !j.ok) throw new Error(j.error ?? "falha");
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setErr(
        e instanceof Error && e.message !== "falha"
          ? e.message
          : "Não foi possível enviar agora. Tente novamente em instantes.",
      );
    }
  }

  if (done)
    return (
      <div className="mt-6 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <h2 className="text-lg font-semibold">Formulário enviado</h2>
        {INTAKE_FINAL.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
    );

  if (step === -1)
    return (
      <div className="card mt-5 space-y-3 p-5 text-sm text-slate-700">
        {INTAKE_INTRO.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <p className="text-slate-500">
          Você pode preencher aos poucos: suas respostas são salvas sozinhas e
          você continua depois pelo mesmo link.
        </p>
        <button type="button" className="btn-primary" onClick={() => go(0)}>
          {Object.keys(initial).length ? `Continuar, ${firstName}` : "Começar"}
        </button>
      </div>
    );

  const sec = INTAKE_SECTIONS[step];
  const last = step === total - 1;
  return (
    <div className="mt-5">
      <div className="mb-3">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Parte {step + 1} de {total}
          </span>
          <span role="status" aria-live="polite">
            {save === "saving" && "Salvando…"}
            {save === "saved" && "Respostas salvas"}
            {save === "error" && (
              <span className="text-red-700">
                Sem conexão. Tentando salvar de novo…
              </span>
            )}
          </span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-brand-700"
            style={{ width: `${((step + 1) / total) * 100}%` }}
          />
        </div>
      </div>
      <section className="card space-y-5 p-5">
        <h2 className="text-lg font-semibold text-brand-900">{sec.title}</h2>
        {sec.questions.map((qn) => {
          const v = answers[qn.id];
          const common = { id: qn.id, name: qn.id };
          return (
            <div key={qn.id}>
              <label
                htmlFor={qn.id}
                className="block text-sm font-medium text-slate-800"
              >
                {qn.n}. {qn.label}
              </label>
              {qn.hint && <p className="text-xs text-slate-500">{qn.hint}</p>}
              {qn.type === "long" ? (
                <textarea
                  {...common}
                  rows={3}
                  maxLength={4000}
                  className="input mt-1"
                  value={(v as string) ?? ""}
                  onChange={(e) => set(qn.id, e.target.value)}
                />
              ) : qn.type === "single" ? (
                <div
                  className="mt-1 space-y-1"
                  role="radiogroup"
                  aria-labelledby={qn.id}
                >
                  {qn.options!.map((o) => (
                    <label key={o} className="flex items-start gap-2 text-sm">
                      <input
                        type="radio"
                        name={qn.id}
                        checked={v === o}
                        onChange={() => set(qn.id, o)}
                        className="mt-1"
                      />
                      <span>{o}</span>
                    </label>
                  ))}
                </div>
              ) : qn.type === "multi" ? (
                <div className="mt-1 space-y-1">
                  {qn.options!.map((o) => {
                    const arr = Array.isArray(v) ? v : [];
                    return (
                      <label key={o} className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={arr.includes(o)}
                          onChange={(e) =>
                            set(
                              qn.id,
                              e.target.checked
                                ? [...arr, o]
                                : arr.filter((x) => x !== o),
                            )
                          }
                          className="mt-1"
                        />
                        <span>{o}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <input
                  {...common}
                  type={
                    qn.type === "date"
                      ? "date"
                      : qn.type === "tel"
                        ? "tel"
                        : "text"
                  }
                  maxLength={300}
                  className="input mt-1"
                  value={(v as string) ?? ""}
                  onChange={(e) => set(qn.id, e.target.value)}
                  autoComplete={
                    qn.id === "q1" ? "name" : qn.id === "q4" ? "tel" : "off"
                  }
                />
              )}
            </div>
          );
        })}
        {err && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {err}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-3 pt-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => go(step - 1)}
          >
            Voltar
          </button>
          {last ? (
            <button type="button" className="btn-primary" onClick={finish}>
              Enviar formulário
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => go(step + 1)}
            >
              Próxima parte
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
