// Menampilkan balasan asisten: paragraf, daftar, tebal, dan rumus (KaTeX).
// Teks AI tidak pernah disisipkan sebagai HTML; hanya keluaran KaTeX (trust: false) yang berupa HTML.
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Fragment, useMemo } from 'react';
import { parseRichText } from './richText.js';
import styles from './RichText.module.css';

function Formula({ tex, display }) {
  const html = useMemo(
    () => katex.renderToString(tex, { displayMode: display, throwOnError: false, trust: false, strict: 'ignore' }),
    [tex, display],
  );
  // Aman: keluaran KaTeX sudah di-escape; perintah berbahaya dimatikan (trust: false)
  return <span className={display ? styles.display : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Inlines({ nodes }) {
  return nodes.map((n, i) => {
    if (n.type === 'text') return <Fragment key={i}>{n.text}</Fragment>;
    if (n.type === 'br') return <br key={i} />;
    if (n.type === 'bold')
      return (
        <strong key={i}>
          <Inlines nodes={n.children} />
        </strong>
      );
    return <Formula key={i} tex={n.tex} display={n.display} />;
  });
}

/** @param {{ text: string }} props */
export default function RichText({ text }) {
  const blocks = useMemo(() => parseRichText(text), [text]);
  return (
    <div className={styles.rich}>
      {blocks.map((b, i) => {
        if (b.type === 'p')
          return (
            <p key={i}>
              <Inlines nodes={b.children} />
            </p>
          );
        const List = b.type === 'ol' ? 'ol' : 'ul';
        return (
          <List key={i}>
            {b.items.map((item, j) => (
              <li key={j}>
                <Inlines nodes={item} />
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
