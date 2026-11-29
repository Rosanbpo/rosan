"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ORIGINS,
  ORIGIN_LABEL,
  checkKey,
  originKey,
  type DocBlock,
  type DocTemplate,
  type DocValues,
  type Row,
} from "@/domain/pf-docs";
import { saveDocChangesAction } from "@/app/actions/pf-docs";

type Save = "idle" | "saving" | "saved" | "error";

const sectionFilled = (s: DocTemplate["sections"][number], v: DocValues) =>
  s.blocks.some((b) => {
    if (b.t === "text" || b.t === "field")
      return typeof v[b.id] === "string" && (v[b.id] as string).trim() !== "";
    if (b.t === "check")
      return b.items.some((_, i) => v[checkKey(b.id, i)] === true);
    if (b.t === "table")
      return (
        (v[b.id] as Row[] | undefined)?.some((r) =>
          Object.entries(r).some(([k, x]) => k !== "_o" && x.trim()),
        ) ?? false
      );
    return false;
  });

export function PfDocEditor({
  clientId,
  docId,
  template,
  initial,
  readOnly,
  refs,
  savedAt: savedAtInit,
}: {
  clientId: string;
  docId: string;
  template: DocTemplate;
  initial: DocValues;
  readOnly: boolean;
  refs: Record<string, { label: string; value: string }>;
  savedAt: string | null;
}) {
  const [values, setValues] = useState<DocValues>(initial);
  const [save, setSave] = useState<Save>("idle");
  const [savedAt, setSavedAt] = useState<string | null>(savedAtInit);
  const [err, setErr] = useState<string | null>(null);
  const dirty = useRef<Set<string>>(new Set());
  const ref = useRef(values);
  ref.current = values;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef(false);

  const flush = useCallback(async () => {
    if (inflight.current || dirty.current.size === 0) return;
    inflight.current = true;
    const keys = [...dirty.current];
    const changes: Record<string, unknown> = {};
    for (const k of keys)
      changes[k] =
        ref.current[k] ?? (k.includes(".") && !k.startsWith("o:") ? false : "");
    setSave("saving");
    try {
      const r = await saveDocChangesAction(clientId, docId, changes);
      if (!r.ok) {
        setErr(r.error ?? "Não foi possível salvar.");
        setSave("error");
        return;
      }
      for (const k of keys)
        if (
          JSON.stringify(ref.current[k] ?? "") ===
          JSON.stringify(changes[k] ?? "")
        )
          dirty.current.delete(k);
      setErr(null);
      setSavedAt(r.savedAt ?? new Date().toISOString());
      setSave(dirty.current.size ? "saving" : "saved");
    } catch {
      setSave("error");
    } finally {
      inflight.current = false;
    }
  }, [clientId, docId]);

  useEffect(() => {
    const t = setInterval(() => {
      if (dirty.current.size) void flush();
    }, 5000);
    const h = (e: BeforeUnloadEvent) => {
      if (dirty.current.size) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", h);
    return () => {
      clearInterval(t);
      window.removeEventListener("beforeunload", h);
    };
  }, [flush]);

  function set(key: string, v: string | boolean | Row[]) {
    setValues((x) => ({ ...x, [key]: v }));
    dirty.current.add(key);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }

  const status =
    save === "saving"
      ? "Salvando…"
      : save === "error"
        ? "Sem conexão. Tentando de novo…"
        : savedAt
          ? `Salvo às ${new Date(savedAt).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}`
          : "";

  function origin(id: string) {
    const k = originKey(id);
    return (
      <select
        aria-label="Origem da informação"
        disabled={readOnly}
        className="input w-auto py-1 text-xs"
        value={(values[k] as string) ?? ""}
        onChange={(e) => set(k, e.target.value)}
      >
        <option value="">Origem…</option>
        {ORIGINS.map((o) => (
          <option key={o} value={o}>
            {ORIGIN_LABEL[o]}
          </option>
        ))}
      </select>
    );
  }

  function block(b: DocBlock) {
    if (b.t === "note")
      return (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          {b.text}
        </p>
      );
    if (b.t === "list") {
      const Tag = b.ordered ? "ol" : "ul";
      return (
        <div>
          {b.title && (
            <p className="text-sm font-medium text-slate-800">{b.title}</p>
          )}
          <Tag
            className={`mt-1 space-y-0.5 pl-5 text-sm text-slate-700 ${b.ordered ? "list-decimal" : "list-disc"}`}
          >
            {b.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </Tag>
        </div>
      );
    }
    if (b.t === "refs") {
      const shown = b.ids
        .map((id) => ({ id, ...refs[id] }))
        .filter((r) => r.label);
      const any = shown.some((r) => r.value);
      return (
        <details className="rounded-lg border border-sky-100 bg-sky-50/50 p-3">
          <summary className="cursor-pointer text-sm font-medium text-sky-900">
            {b.title ?? "Referência do formulário"}{" "}
            {any ? "" : "(sem respostas)"}
          </summary>
          <p className="mt-1 text-xs text-sky-800">
            Declarado pela cliente no formulário de início. Confirme durante a
            reunião.
          </p>
          <dl className="mt-2 space-y-2 text-sm">
            {shown.map((r) => (
              <div key={r.id}>
                <dt className="text-slate-500">{r.label}</dt>
                <dd
                  className={
                    r.value ? "text-slate-800" : "italic text-amber-700"
                  }
                >
                  {r.value || "Não respondida"}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      );
    }
    if (b.t === "text")
      return (
        <label className="block">
          <span className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-800">
            {b.label}
            {b.origin && origin(b.id)}
          </span>
          <textarea
            disabled={readOnly}
            rows={b.rows ?? 3}
            className="input mt-1"
            value={(values[b.id] as string) ?? ""}
            onChange={(e) => set(b.id, e.target.value)}
          />
        </label>
      );
    if (b.t === "field")
      return (
        <label className="block">
          <span className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-800">
            {b.label}
            {b.origin && origin(b.id)}
          </span>
          <input
            disabled={readOnly || b.readOnly}
            type={
              b.input === "date" ? "date" : b.input === "time" ? "time" : "text"
            }
            inputMode={
              b.input === "money" || b.input === "number"
                ? "decimal"
                : undefined
            }
            placeholder={b.input === "money" ? "R$" : undefined}
            className="input mt-1"
            value={(values[b.id] as string) ?? ""}
            onChange={(e) => set(b.id, e.target.value)}
          />
        </label>
      );
    if (b.t === "check")
      return (
        <fieldset>
          {b.title && (
            <legend className="text-sm font-medium text-slate-800">
              {b.title}
            </legend>
          )}
          <div className="mt-1 space-y-1">
            {b.items.map((it, i) => {
              const k = checkKey(b.id, i);
              return (
                <label key={k} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    className="mt-1"
                    checked={values[k] === true}
                    onChange={(e) => set(k, e.target.checked)}
                  />
                  <span
                    className={
                      values[k] === true
                        ? "text-slate-400 line-through"
                        : "text-slate-700"
                    }
                  >
                    {it}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      );
    // tabela
    const rows: Row[] = (() => {
      const cur = (values[b.id] as Row[] | undefined) ?? [];
      if (b.fixed)
        return b.fixed.map((f, i) => ({
          ...(cur[i] ?? {}),
          [b.columns[0].key]: f,
        }));
      const min = b.minRows ?? 1;
      return cur.length >= min
        ? cur
        : [...cur, ...Array.from({ length: min - cur.length }, () => ({}))];
    })();
    const upd = (i: number, key: string, v: string) =>
      set(
        b.id,
        rows.map((r, j) => (j === i ? { ...r, [key]: v } : r)),
      );
    const cell = (r: Row, i: number, c: (typeof b.columns)[number]) =>
      b.fixed && c === b.columns[0] ? (
        <span className="text-sm font-medium text-slate-700">{r[c.key]}</span>
      ) : c.input === "select" ? (
        <select
          disabled={readOnly}
          aria-label={c.label}
          className="input py-1"
          value={r[c.key] ?? ""}
          onChange={(e) => upd(i, c.key, e.target.value)}
        >
          <option value="" />
          {c.options?.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input
          disabled={readOnly}
          aria-label={c.label}
          type={c.input === "date" ? "date" : "text"}
          inputMode={
            c.input === "money" || c.input === "number" ? "decimal" : undefined
          }
          placeholder={c.input === "money" ? "R$" : undefined}
          className="input py-1"
          value={r[c.key] ?? ""}
          onChange={(e) => upd(i, c.key, e.target.value)}
        />
      );
    const originSel = (r: Row, i: number) =>
      b.origin ? (
        <select
          disabled={readOnly}
          aria-label="Origem"
          className="input w-auto py-1 text-xs"
          value={r._o ?? ""}
          onChange={(e) => upd(i, "_o", e.target.value)}
        >
          <option value="">Origem…</option>
          {ORIGINS.map((o) => (
            <option key={o} value={o}>
              {ORIGIN_LABEL[o]}
            </option>
          ))}
        </select>
      ) : null;
    const canAdd = !b.fixed && !readOnly;
    return (
      <div>
        {b.title && (
          <p className="text-sm font-medium text-slate-800">{b.title}</p>
        )}
        {b.layout === "vertical" ? (
          <div className="mt-2 space-y-3">
            {rows.map((r, i) => (
              <div key={i} className="rounded-lg border border-hair p-3">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                  <span>Registro {i + 1}</span>
                  <span className="flex items-center gap-2">
                    {originSel(r, i)}
                    {canAdd && (
                      <button
                        type="button"
                        className="text-red-700"
                        onClick={() =>
                          set(
                            b.id,
                            rows.filter((_, j) => j !== i),
                          )
                        }
                      >
                        Remover
                      </button>
                    )}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {b.columns.map((c) => (
                    <label key={c.key} className="block text-xs text-slate-500">
                      {c.label}
                      <div className="mt-0.5">{cell(r, i, c)}</div>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  {b.columns.map((c) => (
                    <th key={c.key} className="px-1 pb-1 font-medium">
                      {c.label}
                    </th>
                  ))}
                  {b.origin && (
                    <th className="px-1 pb-1 font-medium">Origem</th>
                  )}
                  {canAdd && <th />}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="align-top">
                    {b.columns.map((c) => (
                      <td key={c.key} className="px-1 py-0.5">
                        {cell(r, i, c)}
                      </td>
                    ))}
                    {b.origin && (
                      <td className="px-1 py-0.5">{originSel(r, i)}</td>
                    )}
                    {canAdd && (
                      <td className="px-1 py-0.5">
                        <button
                          type="button"
                          aria-label="Remover linha"
                          className="text-xs text-red-700"
                          onClick={() =>
                            set(
                              b.id,
                              rows.filter((_, j) => j !== i),
                            )
                          }
                        >
                          Remover
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canAdd && (
          <button
            type="button"
            className="btn-secondary btn-sm mt-2"
            onClick={() => set(b.id, [...rows, {}])}
          >
            + Adicionar {b.layout === "vertical" ? "registro" : "linha"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <div
        className="sticky top-0 z-10 -mx-1 mb-3 flex items-center justify-between bg-white/90 px-1 py-2 text-xs backdrop-blur"
        role="status"
        aria-live="polite"
      >
        <span className="text-slate-500">
          {readOnly
            ? "Somente leitura"
            : "As alterações são salvas automaticamente."}
        </span>
        <span className={save === "error" ? "text-red-700" : "text-slate-500"}>
          {status}
        </span>
      </div>
      {err && (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {err}
        </p>
      )}
      <div className="space-y-3">
        {template.sections.map((s, i) => (
          <details
            key={s.id}
            open={i === 0}
            className="rounded-xl border border-hair bg-white"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
              <span className="text-sm font-semibold text-brand-900">
                {s.title}
              </span>
              {sectionFilled(s, values) && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                  com registro
                </span>
              )}
            </summary>
            <div className="space-y-4 border-t border-hair p-4">
              {s.blocks.map((b, j) => (
                <div key={j}>{block(b)}</div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
