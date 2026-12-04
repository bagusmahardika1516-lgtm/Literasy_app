// Pengurai teks balasan asisten → blok sederhana (tanpa HTML mentah dari AI).
// Didukung: paragraf, daftar (- / 1.), **tebal**, rumus LaTeX \( \) \[ \] $ $ $$ $$.
// Semua teks dirender sebagai teks React biasa; hanya rumus yang dirender KaTeX (trust: false).

/**
 * @typedef {{ type: 'text', text: string } | { type: 'math', tex: string, display: boolean }
 *   | { type: 'bold', children: Inline[] } | { type: 'br' }} Inline
 * @typedef {{ type: 'p', children: Inline[] } | { type: 'ul' | 'ol', items: Inline[][] }} Block
 */

const INLINE = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\*\*([\s\S]+?)\*\*/g;
const BULLET = /^\s*[-*•]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;

/** @param {string} text @returns {Inline[]} */
export function parseInline(text) {
  /** @type {Inline[]} */
  const out = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ type: 'text', text: text.slice(last, m.index) });
    const [, paren, bracket, dollars, dollar, bold] = m;
    if (bold !== undefined) out.push({ type: 'bold', children: parseInline(bold) });
    else
      out.push({
        type: 'math',
        tex: (paren ?? bracket ?? dollars ?? dollar).trim(),
        display: Boolean(bracket ?? dollars),
      });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) });
  return out;
}

/** Gabungkan baris paragraf dengan pemisah baris. @param {string[]} lines @returns {Inline[]} */
function joinLines(lines) {
  return lines.flatMap((l, i) => (i === 0 ? parseInline(l) : [{ type: 'br' }, ...parseInline(l)]));
}

/** @param {string} text @returns {Block[]} */
export function parseRichText(text) {
  /** @type {Block[]} */
  const blocks = [];
  for (const chunk of String(text ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)) {
    const lines = chunk.split('\n').filter((l) => l.trim() !== '');
    let para = [];
    /** @type {{ type: 'ul' | 'ol', items: Inline[][] } | null} */
    let list = null;
    const flushPara = () => {
      if (para.length) blocks.push({ type: 'p', children: joinLines(para) });
      para = [];
    };
    for (const line of lines) {
      const kind = BULLET.test(line) ? 'ul' : NUMBERED.test(line) ? 'ol' : null;
      if (kind) {
        flushPara();
        if (!list || list.type !== kind) {
          list = { type: kind, items: [] };
          blocks.push(list);
        }
        list.items.push(parseInline(line.replace(kind === 'ul' ? BULLET : NUMBERED, '')));
      } else {
        list = null;
        para.push(line.trim());
      }
    }
    flushPara();
  }
  return blocks;
}
