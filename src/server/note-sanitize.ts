import sanitizeHtml from "sanitize-html";

const COLOR = [/^#[0-9a-f]{3,8}$/i, /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\)$/i, /^transparent$/i];

/** Deixa só a formatação permitida nos post-its: negrito, listas, cor da letra e grifo. */
export function sanitizeNoteHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "div", "br", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "span", "mark"],
    allowedAttributes: { span: ["style"], mark: ["style"], li: ["style"], p: ["style"], div: ["style"] },
    allowedStyles: { "*": { color: COLOR, "background-color": COLOR } },
    disallowedTagsMode: "discard",
  }).trim();
}
