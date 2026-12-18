import sanitizeHtml from "sanitize-html";

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "b", "strong", "i", "em", "u", "s", "a", "ul", "ol", "li",
    "blockquote", "code", "pre", "h1", "h2", "h3", "h4", "span", "div",
    "table", "thead", "tbody", "tr", "td", "th", "img", "hr",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel"],
    img: ["src", "alt", "width", "height", "style"],
    span: ["style"],
    div: ["style"],
    td: ["style", "colspan", "rowspan"],
    th: ["style", "colspan", "rowspan"],
    table: ["style"],
    p: ["style"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel", "cid", "data"],
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer" },
    }),
  },
};

export function sanitize(dirty: string): string {
  return sanitizeHtml(dirty || "", OPTIONS);
}

/** Plain text preview from HTML (for list cells, snippets). */
export function htmlToText(html: string, max = 200): string {
  const text = sanitizeHtml(html || "", { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? text.slice(0, max) + "…" : text;
}
