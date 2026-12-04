import { describe, expect, it } from 'vitest';
import { parseInline, parseRichText } from './richText.js';

describe('parseInline', () => {
  it('mengenali rumus \\( \\), \\[ \\], $ $, $$ $$', () => {
    const out = parseInline('Rumus \\(\\frac{\\theta}{360}\\) lalu \\[2\\pi r\\] dan $r=7$ serta $$\\pi r^2$$.');
    expect(out.filter((n) => n.type === 'math')).toEqual([
      { type: 'math', tex: '\\frac{\\theta}{360}', display: false },
      { type: 'math', tex: '2\\pi r', display: true },
      { type: 'math', tex: 'r=7', display: false },
      { type: 'math', tex: '\\pi r^2', display: true },
    ]);
  });

  it('tebal boleh berisi rumus', () => {
    expect(parseInline('**luas \\(L\\)** ya')).toEqual([
      {
        type: 'bold',
        children: [
          { type: 'text', text: 'luas ' },
          { type: 'math', tex: 'L', display: false },
        ],
      },
      { type: 'text', text: ' ya' },
    ]);
  });

  it('HTML dari AI tetap teks biasa', () => {
    expect(parseInline('<img src=x onerror=alert(1)>')).toEqual([
      { type: 'text', text: '<img src=x onerror=alert(1)>' },
    ]);
  });

  it('tanda $ tunggal tanpa pasangan bukan rumus', () => {
    expect(parseInline('harga $5 saja')).toEqual([{ type: 'text', text: 'harga $5 saja' }]);
  });
});

describe('parseRichText', () => {
  it('paragraf, baris baru, dan daftar', () => {
    const blocks = parseRichText('Baik.\nKita mulai.\n\n1. Apa yang diketahui?\n2. Apa yang ditanya?\n\n- satu\n- dua');
    expect(blocks.map((b) => b.type)).toEqual(['p', 'ol', 'ul']);
    expect(blocks[0].children.some((n) => n.type === 'br')).toBe(true);
    expect(blocks[1].items).toHaveLength(2);
    expect(blocks[2].items[1]).toEqual([{ type: 'text', text: 'dua' }]);
  });

  it('teks kosong → tanpa blok', () => {
    expect(parseRichText('')).toEqual([]);
    expect(parseRichText(null)).toEqual([]);
  });
});
