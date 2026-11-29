/** Motor de documentos internos da Consultoria PF: roteiros, diagnóstico, planejamento e plano de ação. */
export type DocKind =
  | "ROTEIRO_1"
  | "DIAGNOSTICO"
  | "PLANEJAMENTO"
  | "PLANO_ACAO"
  | "ROTEIRO_2"
  | "ROTEIRO_3";

export type TableColumn = {
  key: string;
  label: string;
  input?: "text" | "money" | "date" | "select" | "number";
  options?: string[];
};

export type DocBlock =
  | { t: "note"; text: string }
  | { t: "list"; title?: string; items: string[]; ordered?: boolean }
  | { t: "refs"; ids: string[]; title?: string }
  | { t: "text"; id: string; label: string; rows?: number; origin?: boolean }
  | {
      t: "field";
      id: string;
      label: string;
      input?: "text" | "date" | "time" | "money" | "number" | "select";
      options?: string[];
      origin?: boolean;
      readOnly?: boolean;
    }
  | { t: "check"; id: string; title?: string; items: string[] }
  | {
      t: "table";
      id: string;
      title?: string;
      columns: TableColumn[];
      fixed?: string[]; // linhas fixas: valor da primeira coluna
      minRows?: number;
      layout?: "vertical";
      origin?: boolean;
    };

export type DocSection = { id: string; title: string; blocks: DocBlock[] };
export type DocTemplate = {
  kind: DocKind;
  title: string;
  subtitle?: string;
  statuses: { key: string; label: string }[];
  sections: DocSection[];
};

export type Row = Record<string, string>;
export type DocValue = string | boolean | Row[];
export type DocValues = Record<string, DocValue>;

export const ORIGINS = ["DECLARADA", "CONFIRMADA", "ESTIMADA", "PENDENTE"] as const;
export type Origin = (typeof ORIGINS)[number];
export const ORIGIN_LABEL: Record<Origin, string> = {
  DECLARADA: "Declarada pela cliente",
  CONFIRMADA: "Confirmada",
  ESTIMADA: "Estimada",
  PENDENTE: "Pendente de confirmação",
};

export const originKey = (id: string) => `o:${id}`;
export const checkKey = (id: string, i: number) => `${id}.${i}`;

/** Chaves aceitas pelo modelo e o tipo de cada uma. */
export function templateKeys(t: DocTemplate) {
  const keys = new Map<
    string,
    { type: "text" | "check" | "table" | "origin"; block?: DocBlock }
  >();
  for (const s of t.sections)
    for (const b of s.blocks) {
      if (b.t === "text" || b.t === "field") {
        keys.set(b.id, { type: "text", block: b });
        if (b.origin) keys.set(originKey(b.id), { type: "origin" });
      } else if (b.t === "check") {
        b.items.forEach((_, i) => keys.set(checkKey(b.id, i), { type: "check" }));
      } else if (b.t === "table") {
        keys.set(b.id, { type: "table", block: b });
      }
    }
  return keys;
}

const MAX_TEXT = 6000;
const MAX_ROWS = 100;
const MAX_CELL = 1500;

/** Valida e limpa um valor vindo do navegador. Devolve undefined se for inválido. */
export function cleanValue(
  kind: "text" | "check" | "table" | "origin",
  block: DocBlock | undefined,
  v: unknown,
): DocValue | undefined {
  if (kind === "check") return typeof v === "boolean" ? v : undefined;
  if (kind === "origin")
    return typeof v === "string" && (ORIGINS as readonly string[]).includes(v) ? v : "";
  if (kind === "text") {
    if (typeof v !== "string") return undefined;
    return v.slice(0, MAX_TEXT);
  }
  if (!block || block.t !== "table" || !Array.isArray(v)) return undefined;
  const cols = new Set([...block.columns.map((c) => c.key), "_o"]);
  const rows: Row[] = [];
  for (const r of v.slice(0, MAX_ROWS)) {
    if (!r || typeof r !== "object") continue;
    const row: Row = {};
    for (const [k, val] of Object.entries(r as Record<string, unknown>)) {
      if (!cols.has(k) || typeof val !== "string") continue;
      if (k === "_o") {
        if ((ORIGINS as readonly string[]).includes(val)) row[k] = val;
      } else row[k] = val.slice(0, MAX_CELL);
    }
    rows.push(row);
  }
  return rows;
}

/** Aplica as alterações recebidas sobre os valores atuais; descarta chaves desconhecidas. */
export function applyChanges(
  t: DocTemplate,
  current: DocValues,
  changes: unknown,
): { next: DocValues; changed: { key: string; de: string; para: string }[] } {
  const keys = templateKeys(t);
  const next: DocValues = { ...current };
  const changed: { key: string; de: string; para: string }[] = [];
  if (!changes || typeof changes !== "object") return { next, changed };
  for (const [k, raw] of Object.entries(changes as Record<string, unknown>)) {
    const def = keys.get(k);
    if (!def) continue;
    const v = cleanValue(def.type, def.block, raw);
    if (v === undefined) continue;
    const before = JSON.stringify(current[k] ?? (def.type === "check" ? false : def.type === "table" ? [] : ""));
    const after = JSON.stringify(v);
    if (before === after) continue;
    next[k] = v;
    const show = (x: unknown) => (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 200);
    changed.push({ key: k, de: show(current[k] ?? ""), para: show(v) });
  }
  return { next, changed };
}

/** Quantos itens do modelo têm algum conteúdo. Serve só de indicador de andamento. */
export function filledCount(t: DocTemplate, v: DocValues) {
  let filled = 0;
  let total = 0;
  for (const [k, def] of templateKeys(t)) {
    if (def.type === "origin") continue;
    total++;
    const x = v[k];
    if (def.type === "check") filled += x === true ? 1 : 0;
    else if (def.type === "table")
      filled += Array.isArray(x) && x.some((r) => Object.entries(r).some(([c, y]) => c !== "_o" && y.trim())) ? 1 : 0;
    else filled += typeof x === "string" && x.trim() ? 1 : 0;
  }
  return { filled, total };
}
