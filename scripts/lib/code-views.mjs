// Code views of a text file, shared by scripts/dup-report.mjs and scripts/engine-move.mjs.
// `bare` drops comments (//, /* */, <!-- -->), `shape` also blanks every string literal and every
// text run between HTML tags. Two copies with the same shape run the same logic on different data
// (slugs, UI text, word lists). A small tokenizer, not a parser: ' and " strings end at a line
// break, regex literals are not recognised. Good enough to compare copies of the same file.

export const normaliseWs = (t) => t.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim().replace(/\s+/g, " ")).filter(Boolean);

/** Index of the closing quote of a ' or " string starting at i (or the line end). */
export function skipQuote(src, i) {
  const q = src[i];
  let j = i + 1;
  while (j < src.length && src[j] !== q && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
  return j;
}

/** Index of the closing backtick of a template literal starting at i, nested ${`…`} included.
 *  The whole template (expressions too) counts as one literal. */
export function skipTemplate(src, i) {
  let j = i + 1;
  while (j < src.length) {
    const c = src[j];
    if (c === "\\") j += 2;
    else if (c === "`") return j;
    else if (c === "$" && src[j + 1] === "{") {
      let depth = 1;
      j += 2;
      while (j < src.length && depth > 0) {
        const d = src[j];
        if (d === "`") j = skipTemplate(src, j) + 1;
        else if (d === "'" || d === '"') j = skipQuote(src, j) + 1;
        else {
          if (d === "{") depth++;
          else if (d === "}") depth--;
          j++;
        }
      }
    } else j++;
  }
  return j;
}

/** { bare, shape }: arrays of whitespace-normalised non-empty lines. `ext` with the dot (".css"). */
export function codeViews(t, ext) {
  const css = ext === ".css";
  const markup = ext === ".astro" || ext === ".html" || ext === ".svg";
  let src = t.replace(/\r\n?/g, "\n");
  if (markup) src = src.replace(/<!--[\s\S]*?-->/g, "");
  let bare = "";
  let shape = "";
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    const n = src[i + 1];
    if (c === "/" && n === "*") {
      const e = src.indexOf("*/", i + 2);
      i = e < 0 ? src.length : e + 2;
    } else if (!css && c === "/" && n === "/" && src[i - 1] !== ":") {
      const e = src.indexOf("\n", i);
      i = e < 0 ? src.length : e;
    } else if (c === "'" || c === '"' || c === "`") {
      const j = c === "`" ? skipTemplate(src, i) : skipQuote(src, i);
      const lit = src.slice(i, j + 1);
      bare += lit;
      shape += c + c;
      i = j + 1;
    } else {
      bare += c;
      shape += c;
      i++;
    }
  }
  if (markup) shape = shape.replace(/>[^<>{}]+</g, "><");
  return { bare: normaliseWs(bare), shape: normaliseWs(shape) };
}
