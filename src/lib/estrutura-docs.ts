import { FileSpreadsheet, FileText, Image as ImageIcon, Link2, Presentation, SquareCheckBig, Video, type LucideIcon } from "lucide-react";

export const DOC_TYPES = ["Documento", "PDF", "Planilha", "Apresentação", "Imagem", "Vídeo", "Formulário", "Link"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_ICON: Record<DocType, LucideIcon> = {
  Documento: FileText, PDF: FileText, Planilha: FileSpreadsheet, Apresentação: Presentation, Imagem: ImageIcon, Vídeo: Video, Formulário: SquareCheckBig, Link: Link2,
};

/** Tipo do arquivo: o que foi escolhido no cadastro; senão, deduzido do endereço do link. */
export function docType(category: string | null, href: string | null): DocType {
  const c = DOC_TYPES.find((t) => t.toLowerCase() === (category ?? "").trim().toLowerCase());
  if (c) return c;
  const h = (href ?? "").toLowerCase();
  if (/docs\.google\.com\/forms|forms\.gle|typeform|tally\.so/.test(h)) return "Formulário";
  if (/docs\.google\.com\/spreadsheets|\.xlsx?($|\?)|\.csv($|\?)/.test(h)) return "Planilha";
  if (/docs\.google\.com\/presentation|canva\.com|\.pptx?($|\?)/.test(h)) return "Apresentação";
  if (/docs\.google\.com\/document|\.docx?($|\?)/.test(h)) return "Documento";
  if (/\.pdf($|\?)/.test(h)) return "PDF";
  if (/\.(png|jpe?g|gif|webp|svg)($|\?)/.test(h)) return "Imagem";
  if (/youtube\.com|youtu\.be|vimeo\.com|loom\.com|\.mp4($|\?)/.test(h)) return "Vídeo";
  return "Link";
}
