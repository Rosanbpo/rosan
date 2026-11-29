import type { DocKind, DocTemplate } from "../pf-docs";
import { ROTEIRO_1 } from "./roteiro1";

export const DOC_TEMPLATES: Partial<Record<DocKind, DocTemplate>> = {
  ROTEIRO_1,
};
export const templateFor = (k: string): DocTemplate | null =>
  DOC_TEMPLATES[k as DocKind] ?? null;
