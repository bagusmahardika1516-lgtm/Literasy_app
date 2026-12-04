// Penilaian di tingkat bagian (ADR-025): kesalahan tidak hilang karena Ulangi/Kembali,
// jawaban Latihan Mandiri tidak bisa direvisi, dan nilai akhir tepat.
import practice from '@content/practice.json';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PracticeScreen from './PracticeScreen.jsx';

vi.mock('../../data/records.js', () => ({
  recordAttempt: vi.fn(),
  recordReflection: vi.fn(),
  recordEffort: vi.fn(),
}));

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const radio = (name) => fireEvent.click(screen.getByRole('radio', { name }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const answer = (value, unit) => {
  type('Jawabanmu', value);
  if (unit) radio(unit);
  click('Cek jawaban');
};

beforeEach(() => vi.clearAllMocks());

describe('Latihan Mandiri: satu kali menjawab', () => {
  it('salah = 0, benar = penuh; Kembali/Ulangi tidak membuka revisi', () => {
    const onDone = vi.fn();
    const section = { id: 'independent', title: 'Latihan Mandiri', support: 'independent', items: ['P11', 'P12', 'P13', 'P14'] };
    render(<PracticeScreen section={section} onBack={vi.fn()} onDone={onDone} />);

    answer('45'); // P11 salah (kunci 90°)
    expect(screen.getByText(practice.independent.wrong)).toBeInTheDocument();
    click(/Lanjut ke soal berikutnya/);

    // Kembali ke P11 → terkunci, tidak bisa dijawab ulang
    click('Kembali');
    expect(screen.getByText(/Soal 1\/4/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(practice.independent.locked))).toBeInTheDocument();
    click('Ulangi dari awal');
    expect(screen.queryByRole('button', { name: 'Cek jawaban' })).not.toBeInTheDocument();
    click(/Lanjut ke soal berikutnya/);

    answer('14', 'cm'); // P12 benar
    click(/Lanjut ke soal berikutnya/);
    answer('21', 'cm'); // P13 benar
    click(/Lanjut ke soal berikutnya/);
    answer('40', 'cm'); // P14 salah (kunci 50)
    click(/Lanjut ke soal berikutnya/);

    expect(onDone).toHaveBeenCalledTimes(1);
    const r = onDone.mock.calls[0][0];
    expect(r.score).toBe(50);
    expect(r.maxScore).toBe(100);
    expect(r.details).toMatchObject({ scoring: 2, full: 2, half: 0, zero: 2 });
    expect(r.details.items.P11).toMatchObject({ topic: 'busur', correct: false, credit: 0 });
    expect(r.details.items.P12).toMatchObject({ topic: 'juring', correct: true, credit: 1 });
  });
});

describe('Soal Kehidupan Nyata: salah lalu benar = ½', () => {
  it('Ulangi (↺) setelah salah tidak mengembalikan nilai penuh', () => {
    const onDone = vi.fn();
    const section = { id: 'literacy', title: 'Soal Kehidupan Nyata', support: 'literacy', items: ['P08', 'P09'] };
    render(<PracticeScreen section={section} onBack={vi.fn()} onDone={onDone} />);

    click(/Lanjut menjawab/);
    answer('10', 'cm'); // P08 salah
    click('Ya, kirim');
    expect(screen.getByText(/Belum tepat|Periksa|keliling/i)).toBeInTheDocument();
    click('Ulangi dari awal'); // mulai ulang soal ini
    click(/Lanjut menjawab/);
    answer('14,67', 'cm'); // benar setelah salah
    click('Ya, kirim');
    click(/Lanjut ke soal berikutnya/);

    click(/Lanjut menjawab/);
    answer('115,5', 'm²'); // P09 benar langsung
    click('Ya, kirim');
    click(/Lanjut ke soal berikutnya/);

    const r = onDone.mock.calls[0][0];
    expect(r.score).toBe(75); // (0,5 + 1) / 2 × 100
    expect(r.details.items.P08).toMatchObject({ credit: 0.5, correct: true, first_try: false });
    expect(r.details.items.P09).toMatchObject({ credit: 1, first_try: true });
  });
});
