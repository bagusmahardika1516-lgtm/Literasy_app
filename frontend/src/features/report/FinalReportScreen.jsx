// Hasil Akhir Belajar (ADR-025): muncul setelah semua bagian wajib (termasuk Uji Akhir) selesai.
// Urutan: judul → rekap Busur → rekap Juring → rekap keseluruhan → Uji Awal & Akhir (terpisah) → satu paragraf
// refleksi. Nilai dibaca dari server (GET /api/progress/summary) — sumber yang sama dengan database.
// Tanpa animasi, poin hadiah, atau peringkat (G3, G10); tidak ada tes tambahan.
import T from '@content/summary.json';
import sequence from '@content/sequence.json';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSummary } from '../../api/client.js';
import { flush, pendingCount } from '../../data/records.js';
import { buildReflection } from '../../engine/report.js';
import Button from '../../ui/Button.jsx';
import { formatNumber, formatScore } from '../../ui/format.js';
import ScreenHeader from '../../ui/ScreenHeader.jsx';
import styles from './FinalReportScreen.module.css';
import RecapTable from './RecapTable.jsx';

const L = T.tables;
const TITLE = Object.fromEntries(sequence.sections.map((s) => [s.id, s.title]));
const row = (key, label, part) => ({ key, label, score: part?.score ?? null, max: part?.max_score ?? null });

export default function FinalReportScreen() {
  const navigate = useNavigate();
  const home = () => navigate('/');
  const [state, setState] = useState({ status: 'loading', data: null });

  const load = useCallback(() => {
    setState({ status: 'loading', data: null });
    // kirim dulu catatan tertunda agar rekap memakai hasil terbaru
    return flush()
      .then(() => getSummary())
      .then((data) => setState({ status: 'ok', data }))
      .catch(() => setState({ status: 'error', data: null }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { status, data } = state;
  return (
    <main className={styles.main}>
      <ScreenHeader title={T.title} onBack={home} onRestart={load} />
      {status === 'loading' && <p role="status">{T.loading}</p>}
      {status === 'error' && (
        <div className={styles.block}>
          <p role="alert">{T.offline}</p>
          <Button block onClick={load}>
            {T.retry}
          </Button>
        </div>
      )}
      {status === 'ok' && !data.complete && (
        <div className={styles.block}>
          <p>{T.incomplete}</p>
          <ul>
            {data.missing.map((id) => (
              <li key={id}>{TITLE[id] ?? id}</li>
            ))}
          </ul>
        </div>
      )}
      {status === 'ok' && data.complete && <Report data={data} />}
      <Button block onClick={home} className={styles.home}>
        {T.backHome}
      </Button>
    </main>
  );
}

function Report({ data }) {
  const topicRows = (topic) => data.activities.map((a) => row(a.section_id, a.title, a.topics[topic]));
  const labels = { colScore: L.colScore, colMax: L.colMax, colPct: L.colPct, notTaken: L.notTaken };
  const pct = data.total.max_score ? (100 * data.total.score) / data.total.max_score : 0;
  return (
    <>
      <h1 className={styles.title}>
        {T.title}
        <span className={styles.subtitle}>{T.subtitle}</span>
      </h1>
      {pendingCount() > 0 && <p className={styles.note}>{T.pending}</p>}

      <RecapTable
        id="rekap-busur"
        tone="arc"
        title={L.busur}
        firstCol={L.colActivity}
        rows={topicRows('busur')}
        total={row('total', L.total, data.topics.busur)}
        labels={labels}
      />
      <RecapTable
        id="rekap-juring"
        tone="sector"
        title={L.juring}
        firstCol={L.colActivity}
        rows={topicRows('juring')}
        total={row('total', L.total, data.topics.juring)}
        labels={labels}
      />
      <RecapTable
        id="rekap-keseluruhan"
        title={L.overall}
        firstCol={L.colMaterial}
        rows={[row('busur', L.materialBusur, data.topics.busur), row('juring', L.materialJuring, data.topics.juring)]}
        total={row('total', L.total, data.total)}
        labels={labels}
      />
      <p className={styles.grand}>
        <span className="num">{formatScore(data.total.score, data.total.max_score)}</span>
        <span className={`num ${styles.grandPct}`}>{formatNumber(pct)}%</span>
      </p>

      <RecapTable
        id="rekap-uji"
        title={L.tests}
        firstCol={L.colTest}
        rows={[row('pre', L.pre, data.tests.pre), row('post', L.post, data.tests.post)]}
        labels={labels}
      />
      <p className={styles.note}>{L.testsNote}</p>

      <section className={styles.block} aria-labelledby="refleksi">
        <h2 id="refleksi" className={styles.blockTitle}>
          {L.reflection}
        </h2>
        <p className={styles.paragraph}>{buildReflection(data, T)}</p>
      </section>
    </>
  );
}
