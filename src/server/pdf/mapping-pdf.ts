import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { DIAGNOSIS_SECTIONS, displayAnswer, type Answers } from "@/domain/diagnosis-form";

const NAVY = rgb(0x0b / 255, 0x16 / 255, 0x32 / 255);
const GOLD = rgb(0xd2 / 255, 0xb3 / 255, 0x7d / 255);
const GREY = rgb(0.4, 0.42, 0.47);
const INK = rgb(0.1, 0.12, 0.17);

const W = 595.28;
const H = 841.89;
const M = 50;

/** Fontes padrão do PDF só desenham Latin-1: tira emojis e símbolos fora dele. */
function clean(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\n\x20-\x7E -ÿ]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of clean(text).split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) <= width) line = test;
      else {
        if (line) out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

export interface MappingPdfInput {
  company: string;
  answers: Answers;
  submittedAt?: Date | null;
  origin: string;
}

/** PDF das respostas do mapeamento financeiro, com a identidade da Rosan. */
export async function mappingPdf({ company, answers, submittedAt, origin }: MappingPdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Mapeamento financeiro - ${clean(company)}`);
  pdf.setAuthor("Rosan Finanças");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const width = W - M * 2;

  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const pages: PDFPage[] = [page];

  const header = () => {
    page.drawRectangle({ x: 0, y: H - 92, width: W, height: 92, color: NAVY });
    page.drawText("ROSAN FINANÇAS", { x: M, y: H - 36, size: 9, font: bold, color: GOLD });
    page.drawText("Mapeamento financeiro", { x: M, y: H - 62, size: 20, font: bold, color: rgb(1, 1, 1) });
    page.drawRectangle({ x: M, y: H - 70, width: 46, height: 2, color: GOLD });
    y = H - 92 - 30;
  };
  const newPage = () => {
    page = pdf.addPage([W, H]);
    pages.push(page);
    y = H - M;
  };
  const ensure = (need: number) => {
    if (y - need < M + 20) newPage();
  };
  header();

  const nameLines = wrap(company, bold, 15, width);
  for (const l of nameLines) {
    page.drawText(l, { x: M, y, size: 15, font: bold, color: NAVY });
    y -= 20;
  }
  const meta = submittedAt ? `Respondido em ${submittedAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} às ${submittedAt.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}` : "Respostas lançadas pela equipe";
  page.drawText(meta, { x: M, y, size: 9, font: regular, color: GREY });
  y -= 26;

  for (const sec of DIAGNOSIS_SECTIONS) {
    const rows = sec.questions.map((q) => ({ q, v: displayAnswer(answers, q) })).filter((r) => r.v);
    if (!rows.length) continue;
    ensure(60);
    page.drawText(clean(sec.title).toUpperCase(), { x: M, y, size: 10, font: bold, color: NAVY });
    y -= 6;
    page.drawRectangle({ x: M, y, width, height: 1, color: GOLD });
    y -= 16;
    for (const { q, v } of rows) {
      const qLines = wrap(q.label, regular, 8.5, width);
      const vLines = wrap(v, bold, 10.5, width);
      ensure(qLines.length * 11 + vLines.length * 14 + 10);
      for (const l of qLines) {
        page.drawText(l, { x: M, y, size: 8.5, font: regular, color: GREY });
        y -= 11;
      }
      for (const l of vLines) {
        ensure(14);
        page.drawText(l, { x: M, y, size: 10.5, font: bold, color: INK });
        y -= 14;
      }
      y -= 8;
    }
    y -= 6;
  }

  pages.forEach((p, i) => {
    p.drawText(`${clean(origin)}  |  Página ${i + 1} de ${pages.length}`, { x: M, y: 28, size: 8, font: regular, color: GREY });
  });
  return pdf.save();
}
