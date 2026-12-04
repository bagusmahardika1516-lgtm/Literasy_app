// Tabel rekap nilai: nama · nilai diperoleh · nilai maksimal · persentase capaian (ADR-025).
import { formatNumber } from '../../ui/format.js';
import styles from './FinalReportScreen.module.css';

/**
 * @typedef {{ key: string, label: string, score: number | null, max: number | null }} RecapRow
 * @param {{ id: string, title: string, firstCol: string, rows: RecapRow[], total?: RecapRow,
 *   labels: { colScore: string, colMax: string, colPct: string, notTaken: string }, tone?: 'arc'|'sector' }} props
 */
export default function RecapTable({ id, title, firstCol, rows, total, labels, tone }) {
  const pct = (r) => (r.max ? `${formatNumber((100 * r.score) / r.max)}%` : '–');
  const cells = (r) =>
    r.score === null || r.max === null ? (
      <td colSpan={3} className={styles.empty}>
        {labels.notTaken}
      </td>
    ) : (
      <>
        <td className="num">{formatNumber(r.score)}</td>
        <td className="num">{formatNumber(r.max)}</td>
        <td className="num">{pct(r)}</td>
      </>
    );
  return (
    <section className={styles.block} aria-labelledby={id}>
      <h2 id={id} className={`${styles.blockTitle} ${tone ? styles[tone] : ''}`}>
        {title}
      </h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{firstCol}</th>
              <th scope="col">{labels.colScore}</th>
              <th scope="col">{labels.colMax}</th>
              <th scope="col">{labels.colPct}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.label}</th>
                {cells(r)}
              </tr>
            ))}
          </tbody>
          {total && (
            <tfoot>
              <tr>
                <th scope="row">{total.label}</th>
                {cells(total)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}
