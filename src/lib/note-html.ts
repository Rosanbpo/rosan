/** Utilidades puras do texto formatado dos post-its (HTML limpo). Sem dependências, usável no cliente e no servidor. */

export const isHtmlNote = (s: string) => /<(p|div|ul|ol|li|strong|b|em|i|u|s|span|mark|br)[\s>/]/i.test(s);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/** Converte o texto simples antigo (linhas, "- " e **negrito**) em HTML, para abrir no editor. */
export function textToHtml(text: string): string {
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  const close = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || num) {
      const want = bullet ? "ul" : "ol";
      if (list !== want) {
        close();
        out.push(`<${want}>`);
        list = want;
      }
      out.push(`<li>${inline((bullet ?? num)![1]!)}</li>`);
    } else {
      close();
      out.push(line.trim() ? `<p>${inline(line)}</p>` : "<p><br></p>");
    }
  }
  close();
  return out.join("");
}

/** Texto puro (para título, prévia e busca) a partir do HTML ou do texto antigo. */
export function noteToText(content: string): string {
  if (!isHtmlNote(content)) return content.replace(/\*\*/g, "");
  return content
    .replace(/<\/(p|div|li)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
