import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client.js';
import TutorLauncher from './TutorLauncher.jsx';
import { TutorProvider, useTutorFocus } from './TutorProvider.jsx';

vi.mock('../../data/records.js', () => ({ recordAttempt: vi.fn(), recordReflection: vi.fn(), recordEffort: vi.fn() }));
vi.mock('../auth/AuthProvider.jsx', () => ({ useAuth: () => ({ student: { code: 'S01' } }) }));
vi.mock('../../api/client.js', async (orig) => ({
  ...(await orig()),
  getTutorStatus: vi.fn(),
  tutorChat: vi.fn(),
}));
const api = await import('../../api/client.js');

const GUIDED = { id: 'guided', kind: 'practice', title: 'Latihan Terbimbing' };

function Problem() {
  useTutorFocus({ itemId: 'P01', label: 'Jari-jari 7 cm', wrongAttempts: 1, hintsOpened: 2, lastAnswer: null });
  return null;
}

function renderLauncher(section = GUIDED, withProblem = true) {
  return render(
    <TutorProvider>
      {withProblem && <Problem />}
      <TutorLauncher section={section} />
    </TutorProvider>,
  );
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

async function openPanel() {
  fireEvent.click(await screen.findByRole('button', { name: /Tanya Asisten/ }));
  return screen.findByRole('dialog', { name: 'Asisten Belajar' });
}

beforeEach(() => {
  vi.mocked(api.getTutorStatus)
    .mockReset()
    .mockResolvedValue({ enabled: true, disabled_kinds: ['mltest', 'diagnostic'] });
  vi.mocked(api.tutorChat).mockReset();
});

describe('Asisten belajar', () => {
  it('tombol tampil di latihan dan panel menampilkan konteks soal', async () => {
    renderLauncher();
    await openPanel();
    expect(screen.getByText(/Aku membantumu berpikir/)).toBeInTheDocument();
    expect(screen.getByText(/Jari-jari 7 cm/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aku bingung mulai dari mana' })).toBeInTheDocument();
  });

  it.each([
    ['mltest', { id: 'pretest', kind: 'mltest', title: 'Uji Awal' }],
    ['diagnostic', { id: 'diagnostic', kind: 'diagnostic', title: 'Cek Prasyarat' }],
  ])('tidak tampil di %s', async (_, section) => {
    renderLauncher(section, false);
    await waitFor(() => expect(api.getTutorStatus).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /Tanya Asisten/ })).not.toBeInTheDocument();
  });

  it('tidak tampil bila asisten belum diaktifkan di server', async () => {
    vi.mocked(api.getTutorStatus).mockResolvedValue({ enabled: false, disabled_kinds: [] });
    renderLauncher();
    await waitFor(() => expect(screen.queryByRole('button', { name: /Tanya Asisten/ })).not.toBeInTheDocument());
  });

  it('kirim pesan → indikator proses → balasan dengan rumus & tahap', async () => {
    const d = deferred();
    vi.mocked(api.tutorChat).mockReturnValue(d.promise);
    renderLauncher();
    await openPanel();

    fireEvent.change(screen.getByLabelText('Tulis pertanyaanmu…'), { target: { value: 'Ini busur atau juring?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim' }));

    expect(screen.getByRole('status')).toHaveTextContent('Asisten sedang berpikir…');
    expect(screen.getByRole('button', { name: 'Kirim' })).toBeDisabled();
    expect(screen.getByText('Ini busur atau juring?')).toBeInTheDocument();

    const [context, messages] = vi.mocked(api.tutorChat).mock.calls[0];
    expect(context).toEqual({
      section_id: 'guided',
      item_id: 'P01',
      wrong_attempts: 1,
      hints_opened: 2,
      last_answer: null,
    });
    expect(messages).toEqual([{ role: 'user', content: 'Ini busur atau juring?' }]);

    d.resolve({
      reply: 'Rumusnya \\(\\frac{\\theta}{360^\\circ} \\times 2\\pi r\\). Apa yang ditanya?',
      stage: 'konsep',
    });
    expect(await screen.findByText(/Apa yang ditanya\?/)).toBeInTheDocument();
    expect(screen.queryByText('Asisten sedang berpikir…')).not.toBeInTheDocument();
    expect(screen.getByText('Tahap: Menghubungkan dengan konsep')).toBeInTheDocument();
    expect(document.querySelector('.katex')).not.toBeNull(); // rumus dirender KaTeX
  });

  it('Enter mengirim, riwayat ikut terkirim pada pertanyaan berikutnya', async () => {
    vi.mocked(api.tutorChat).mockResolvedValue({ reply: 'Coba sebutkan jari-jarinya.', stage: 'informasi' });
    renderLauncher();
    await openPanel();
    const input = screen.getByLabelText('Tulis pertanyaanmu…');
    fireEvent.change(input, { target: { value: 'halo' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await screen.findByText('Coba sebutkan jari-jarinya.');
    fireEvent.change(input, { target: { value: '7 cm' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(api.tutorChat).toHaveBeenCalledTimes(2));
    expect(vi.mocked(api.tutorChat).mock.calls[1][1].map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
  });

  it('gagal → pesan error + coba lagi tanpa menggandakan pesan', async () => {
    vi.mocked(api.tutorChat)
      .mockRejectedValueOnce(new ApiError('Asisten terlalu lama menjawab. Coba kirim lagi.', 504, 'tutor_timeout'))
      .mockResolvedValueOnce({ reply: 'Sudah tersambung lagi.', stage: null });
    renderLauncher();
    await openPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Aku bingung mulai dari mana' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('terlalu lama');
    fireEvent.click(screen.getByRole('button', { name: 'Coba kirim lagi' }));
    expect(await screen.findByText('Sudah tersambung lagi.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(vi.mocked(api.tutorChat).mock.calls[1][1]).toEqual([
      { role: 'user', content: 'Aku bingung mulai dari mana' },
    ]);
    expect(screen.getAllByText('Aku bingung mulai dari mana')).toHaveLength(1);
  });

  it('percakapan baru menghapus riwayat', async () => {
    vi.mocked(api.tutorChat).mockResolvedValue({ reply: 'Balasan pertama.', stage: 'awal' });
    renderLauncher();
    await openPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Ini busur atau juring?' }));
    await screen.findByText('Balasan pertama.');
    fireEvent.click(screen.getByRole('button', { name: 'Percakapan baru' }));
    expect(screen.queryByText('Balasan pertama.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ini busur atau juring?' })).toBeInTheDocument();
  });

  it('tombol tutup & Esc menutup panel', async () => {
    renderLauncher();
    await openPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await openPanel();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Asisten + layar latihan', () => {
  it('jawaban salah terakhir & jumlah percobaan ikut sebagai konteks', async () => {
    const { default: ProblemView } = await import('../practice/ProblemView.jsx');
    const problems = (await import('@content/problems.json')).default.problems;
    const P13 = problems.find((p) => p.id === 'P13');
    vi.mocked(api.tutorChat).mockResolvedValue({ reply: 'Coba lihat satuannya.', stage: 'periksa' });
    const section = { id: 'independent', kind: 'practice', title: 'Latihan Mandiri' };
    render(
      <TutorProvider>
        <ProblemView problem={P13} sectionId="independent" support="independent" streakNoHint={0} onSolved={vi.fn()} />
        <TutorLauncher section={section} />
      </TutorProvider>,
    );
    fireEvent.change(screen.getByLabelText('Jawabanmu'), { target: { value: '21' } });
    fireEvent.click(screen.getByRole('radio', { name: 'cm²' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cek jawaban' }));

    await openPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Tolong periksa langkahku' }));
    await screen.findByText('Coba lihat satuannya.');
    expect(vi.mocked(api.tutorChat).mock.calls[0][0]).toMatchObject({
      section_id: 'independent',
      item_id: 'P13',
      wrong_attempts: 1,
      last_answer: { value: '21', unit: 'cm2', correct: false },
    });
  });
});
