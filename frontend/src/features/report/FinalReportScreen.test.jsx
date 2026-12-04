import T from '@content/summary.json';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FinalReportScreen from './FinalReportScreen.jsx';

vi.mock('../../api/client.js', () => ({ getSummary: vi.fn() }));
vi.mock('../../data/records.js', () => ({ flush: vi.fn(() => Promise.resolve()), pendingCount: vi.fn(() => 0) }));
const { getSummary } = await import('../../api/client.js');

const part = (score, max_score, extra = {}) => ({ score, max_score, items: 0, full: 0, half: 0, zero: 0, ...extra });
const act = (section_id, title, support, busur, juring, bMax, jMax) => ({
  ...part(busur + juring, 100),
  section_id,
  title,
  support,
  done: true,
  legacy: false,
  topics: { busur: part(busur, bMax), juring: part(juring, jMax) },
});

const COMPLETE = {
  complete: true,
  missing: [],
  activities: [
    act('guided', 'Latihan Terbimbing', 'guided', 50, 41.67, 50, 50),
    act('independent', 'Latihan Mandiri', 'independent', 25, 50, 50, 50),
    act('literacy', 'Soal Kehidupan Nyata', 'literacy', 37.5, 56.25, 37.5, 62.5),
  ],
  topics: { busur: part(112.5, 137.5), juring: part(147.92, 162.5) },
  total: part(260.42, 300),
  tests: { pre: part(9, 24), post: part(15.5, 24) },
};

const show = () =>
  render(
    <MemoryRouter>
      <FinalReportScreen />
    </MemoryRouter>,
  );

beforeEach(() => vi.clearAllMocks());

describe('Halaman Hasil Akhir Belajar', () => {
  it('urutan: judul → busur → juring → keseluruhan → uji → paragraf', async () => {
    getSummary.mockResolvedValue(COMPLETE);
    show();
    await screen.findByRole('heading', { level: 1, name: /Hasil Akhir Belajar/ });
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([T.tables.busur, T.tables.juring, T.tables.overall, T.tables.tests, T.tables.reflection]);

    expect(screen.getAllByRole('table')).toHaveLength(4);
    const busur = screen.getByRole('region', { name: T.tables.busur });
    expect(within(busur).getByText('112,5')).toBeInTheDocument();
    expect(within(busur).getByText('137,5')).toBeInTheDocument();
    const overall = screen.getByRole('region', { name: T.tables.overall });
    expect(within(overall).getByText('260,42')).toBeInTheDocument();
    expect(within(overall).getByText('300')).toBeInTheDocument();
    expect(screen.getByText('260,42/300')).toBeInTheDocument();

    const tests = screen.getByRole('region', { name: T.tables.tests });
    expect(within(tests).getByText('15,5')).toBeInTheDocument();

    const para = screen.getByRole('region', { name: T.tables.reflection }).querySelectorAll('p');
    expect(para).toHaveLength(1); // satu paragraf utuh, tanpa subjudul terpisah
    expect(para[0].textContent).toMatch(/260,42 dari 300 poin/);
  });

  it('belum lengkap → daftar bagian yang belum selesai, tanpa tabel', async () => {
    getSummary.mockResolvedValue({ ...COMPLETE, complete: false, missing: ['posttest'] });
    show();
    expect(await screen.findByText('Uji Akhir Literasi')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('gagal memuat → pesan + coba lagi', async () => {
    getSummary.mockRejectedValue(new Error('offline'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent(T.offline);
    expect(screen.getByRole('button', { name: T.retry })).toBeInTheDocument();
  });
});
