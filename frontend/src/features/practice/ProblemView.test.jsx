import data from '@content/problems.json';
import practice from '@content/practice.json';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProblemView from './ProblemView.jsx';

vi.mock('../../data/records.js', () => ({
  recordAttempt: vi.fn(),
  recordReflection: vi.fn(),
  recordEffort: vi.fn(),
}));
const { recordAttempt } = await import('../../data/records.js');

const P = Object.fromEntries(data.problems.map((p) => [p.id, p]));
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const radio = (name) => fireEvent.click(screen.getByRole('radio', { name }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.clearAllMocks());

describe('Latihan terbimbing (Step Solver) P01', () => {
  it('menuntun 5 langkah, cek kewajaran, lalu benar', () => {
    const onSolved = vi.fn();
    render(<ProblemView problem={P.P01} sectionId="guided" support="guided" streakNoHint={0} onSolved={onSolved} />);

    radio(/Panjang busur/);
    click('Cek langkah');
    type('Jari-jari (r)', '7');
    type('Sudut pusat (θ)', '90');
    click('Cek langkah');
    type(practice.steps.fraction.hint, '1/4');
    click('Cek langkah');
    radio('θ/360° × 2πr');
    click('Cek langkah');

    type('Hasil', '11');
    radio('cm');
    click('Cek jawaban');
    expect(screen.getByText(/Cek dulu sebelum kirim/)).toBeInTheDocument();
    expect(screen.getByText(/Keliling lingkaran = 44 cm/)).toBeInTheDocument();
    click('Ya, kirim');

    expect(screen.getByText(/Tepat/)).toBeInTheDocument();
    expect(recordAttempt).toHaveBeenCalledWith(expect.objectContaining({ problem_id: 'P01', correct: true }));
    // P01 punya prompt "Jelaskan ke Teman" (SE1)
    radio('Karena busur bagian dari keliling');
    click('Kirim penjelasan');
    click('Lanjut →');
    click(/Lanjut ke soal berikutnya/);
    expect(onSolved).toHaveBeenCalledWith({ hintsUsed: 0, correct: true, firstTry: true });
  });

  it('salah lalu benar: kesalahan dilaporkan (½ nilai) dan siswa tetap bisa memperbaiki', () => {
    const onSolved = vi.fn();
    const onMistake = vi.fn();
    render(
      <ProblemView
        problem={P.P01}
        sectionId="guided"
        support="guided"
        streakNoHint={0}
        onMistake={onMistake}
        onSolved={onSolved}
      />,
    );
    radio(/Luas juring/); // langkah salah → umpan balik pancingan, bukan jawaban
    click('Cek langkah');
    expect(screen.getByText(practice.steps.asked.wrong)).toBeInTheDocument();
    expect(onMistake).toHaveBeenCalledTimes(1);
    radio(/Panjang busur/);
    click('Cek langkah');
    type('Jari-jari (r)', '7');
    type('Sudut pusat (θ)', '90');
    click('Cek langkah');
    type(practice.steps.fraction.hint, '1/4');
    click('Cek langkah');
    radio('θ/360° × 2πr');
    click('Cek langkah');
    type('Hasil', '12');
    radio('cm');
    click('Cek jawaban');
    click('Ya, kirim');
    expect(onMistake).toHaveBeenCalledTimes(2);
    type('Hasil', '11');
    click('Cek jawaban');
    click('Ya, kirim');
    expect(screen.getByText(/Tepat/)).toBeInTheDocument();
    radio('Karena busur bagian dari keliling');
    click('Kirim penjelasan');
    click('Lanjut →');
    click(/Lanjut ke soal berikutnya/);
    expect(onSolved).toHaveBeenCalledWith({ hintsUsed: 0, correct: true, firstTry: false });
  });

  it('memberi umpan balik khusus saat rumus tertukar (IL01)', () => {
    render(<ProblemView problem={P.P01} sectionId="guided" support="guided" streakNoHint={0} onSolved={vi.fn()} />);
    radio(/Panjang busur/);
    click('Cek langkah');
    type('Jari-jari (r)', '7');
    type('Sudut pusat (θ)', '90');
    click('Cek langkah');
    type(practice.steps.fraction.hint, '0,25');
    click('Cek langkah');
    radio('θ/360° × πr²');
    click('Cek langkah');
    expect(screen.getByText(practice.steps.formula.wrongArc)).toBeInTheDocument();
  });

  it('petunjuk dibuka bertahap dan tercatat', () => {
    render(<ProblemView problem={P.P02} sectionId="guided" support="guided" streakNoHint={0} onSolved={vi.fn()} />);
    click(/Petunjuk \(3\)/);
    expect(screen.getByText(P.P02.hints[0])).toBeInTheDocument();
    expect(screen.queryByText(P.P02.hints[1])).not.toBeInTheDocument();
    click(/Petunjuk \(2\)/);
    expect(screen.getByText(P.P02.hints[1])).toBeInTheDocument();
  });
});

describe('Latihan mandiri', () => {
  const view = (props) =>
    render(<ProblemView problem={P.P13} sectionId="independent" support="independent" streakNoHint={0} {...props} />);

  it('petunjuk dibatasi 1; jawaban salah langsung terkunci tanpa revisi (nilai 0)', () => {
    const onSolved = vi.fn();
    const onMistake = vi.fn();
    view({ onSolved, onMistake });
    expect(screen.getByRole('button', { name: /Petunjuk \(1\)/ })).toBeInTheDocument();
    expect(screen.getByText(practice.independent.note)).toBeInTheDocument();
    type('Jawabanmu', '21');
    radio('cm²');
    click('Cek jawaban');
    expect(screen.getByText(/Yang ditanya panjang/)).toBeInTheDocument();
    expect(screen.getByText(practice.independent.wrong)).toBeInTheDocument();
    expect(onMistake).toHaveBeenCalledTimes(1);
    // Tidak ada kesempatan mengulang: tombol cek hilang, isian terkunci
    expect(screen.queryByRole('button', { name: 'Cek jawaban' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Jawabanmu')).toBeDisabled();
    click(/Lanjut ke soal berikutnya/);
    expect(onSolved).toHaveBeenCalledWith({ hintsUsed: 0, correct: false, firstTry: false });
  });

  it('jawaban benar → nilai penuh', () => {
    const onSolved = vi.fn();
    view({ onSolved });
    type('Jawabanmu', '21');
    radio('cm');
    click('Cek jawaban');
    expect(screen.getByText(/Tepat/)).toBeInTheDocument();
    click(/Lanjut ke soal berikutnya/);
    expect(onSolved).toHaveBeenCalledWith({ hintsUsed: 0, correct: true, firstTry: true });
  });

  it('isian bukan angka belum dihitung sebagai jawaban', () => {
    const onMistake = vi.fn();
    view({ onSolved: vi.fn(), onMistake });
    type('Jawabanmu', 'dua');
    radio('cm');
    click('Cek jawaban');
    expect(screen.getByText(/Tulis jawaban berupa angka/)).toBeInTheDocument();
    expect(onMistake).not.toHaveBeenCalled();
    expect(screen.queryByText(practice.independent.wrong)).not.toBeInTheDocument();
  });

  it('soal yang sudah dijawab tampil terkunci', () => {
    const onSolved = vi.fn();
    view({ onSolved, locked: { correct: false } });
    expect(screen.getByText(new RegExp(practice.independent.locked))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cek jawaban' })).not.toBeInTheDocument();
    click(/Lanjut ke soal berikutnya/);
    expect(onSolved).toHaveBeenCalledWith(null);
  });
});

describe('Soal literasi P15', () => {
  it('tandai info → hitung → ambil keputusan', () => {
    render(<ProblemView problem={P.P15} sectionId="literacy" support="literacy" streakNoHint={0} onSolved={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '14' }));
    expect(screen.getByText(/Yang kamu tandai:/).parentElement).toHaveTextContent('14');
    click(/Lanjut menjawab/);
    type('Jawabanmu', '1.250.000');
    click('Cek jawaban');
    expect(screen.getByText(/Tepat/)).toBeInTheDocument();
    radio('ya');
    expect(screen.getByText(/Bandingkan lagi/)).toBeInTheDocument();
    radio('tidak');
    expect(screen.getByText(/Keputusanmu tepat/)).toBeInTheDocument();
  });
});

describe('Bantuan bertahap setelah jawaban salah (F10, G7)', () => {
  it('P16: salah ke-1 → bantuan 1, salah ke-2 → bantuan 2, tanpa pesan umum; benar → bantuan hilang', () => {
    render(<ProblemView problem={P.P16} sectionId="literacy" support="literacy" streakNoHint={0} onSolved={vi.fn()} />);
    click(/Lanjut menjawab/);
    expect(screen.queryByText(/Bantuan 1 dari 3/)).not.toBeInTheDocument();
    radio('B');
    click('Cek jawaban');
    expect(screen.getByText(practice.retry.intro[0])).toBeInTheDocument();
    expect(screen.getByText(P.P16.retryHints[0])).toBeInTheDocument();
    expect(screen.queryByText(/Coba hitung dan bandingkan lagi/)).not.toBeInTheDocument();
    radio('Sama');
    // Saat memperbaiki: petunjuk tetap terlihat, kalimat "belum tepat" disembunyikan
    expect(screen.getByText(P.P16.retryHints[0])).toBeInTheDocument();
    expect(screen.queryByText(practice.retry.intro[0])).not.toBeInTheDocument();
    click('Cek jawaban');
    expect(screen.getByText(practice.retry.intro[1])).toBeInTheDocument();
    expect(screen.getByText(P.P16.retryHints[1])).toBeInTheDocument();
    expect(screen.queryByText(P.P16.retryHints[0])).not.toBeInTheDocument();
    radio('A');
    click('Cek jawaban');
    expect(screen.getByText(/Tepat/)).toBeInTheDocument();
    expect(screen.queryByText(/Bantuan \d dari 3/)).not.toBeInTheDocument();
  });

  it('P01: miskonsepsi tetap disebut, lalu petunjuk khusus soal', () => {
    render(<ProblemView problem={P.P01} sectionId="guided" support="guided" streakNoHint={0} onSolved={vi.fn()} />);
    radio(/Panjang busur/);
    click('Cek langkah');
    type('Jari-jari (r)', '7');
    type('Sudut pusat (θ)', '90');
    click('Cek langkah');
    type(practice.steps.fraction.hint, '1/4');
    click('Cek langkah');
    radio('θ/360° × 2πr');
    click('Cek langkah');
    type('Hasil', '44');
    radio('cm');
    click('Cek jawaban');
    click('Ya, kirim');
    expect(screen.getByText(/Itu keliling seluruh lingkaran/)).toBeInTheDocument();
    expect(screen.getByText(P.P01.retryHints[0])).toBeInTheDocument();
    type('Hasil', '12');
    click('Cek jawaban');
    click('Ya, kirim');
    expect(screen.getByText(P.P01.retryHints[1])).toBeInTheDocument();
    type('Hasil', '13');
    click('Cek jawaban');
    click('Ya, kirim');
    type('Hasil', '14');
    click('Cek jawaban');
    click('Ya, kirim');
    // Tingkat 3 adalah yang terakhir: tetap tampil, tidak pernah memberi jawaban akhir
    expect(screen.getByText(P.P01.retryHints[2])).toBeInTheDocument();
  });

  it('Latihan Mandiri tidak memberi bantuan setelah salah (hanya satu kali menjawab)', () => {
    render(
      <ProblemView problem={P.P13} sectionId="independent" support="independent" streakNoHint={0} onSolved={vi.fn()} />,
    );
    type('Jawabanmu', '7');
    radio('cm');
    click('Cek jawaban');
    expect(screen.queryByText(/Bantuan \d dari/)).not.toBeInTheDocument();
  });
});
