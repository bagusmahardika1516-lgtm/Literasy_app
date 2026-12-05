import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ student: { code: 'S01', username: 's01' } }));
vi.mock('../features/auth/AuthProvider.jsx', () => ({ useAuth: () => auth }));
vi.mock('./player.js', () => ({
  isAudioSupported: () => true,
  startMusic: vi.fn(() => Promise.resolve()),
  stopMusic: vi.fn(),
  setMusicVolume: vi.fn(),
  playClick: vi.fn(),
  onVisibility: vi.fn(),
}));

const player = await import('./player.js');
const { AudioProvider } = await import('./AudioProvider.jsx');
const { default: MusicCard } = await import('./MusicCard.jsx');
const { default: ScreenHeader } = await import('../ui/ScreenHeader.jsx');
const settings = await import('./settings.js');

function App() {
  return (
    <AudioProvider>
      <MusicCard />
      <button type="button">Lanjut</button>
    </AudioProvider>
  );
}

describe('suara di aplikasi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    settings._reload();
    auth.student = { code: 'S01', username: 's01' };
  });

  it('musik hanya mulai setelah "Putar Musik" ditekan, volume awal 20%', async () => {
    render(<App />);
    expect(player.startMusic).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Putar Musik' })));
    expect(player.startMusic).toHaveBeenCalledWith(0.2);
    expect(screen.getByRole('button', { name: 'Hentikan' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hentikan' }));
    expect(player.stopMusic).toHaveBeenCalled();
  });

  it('bunyi klik mati secara bawaan; dinyalakan terpisah dari musik', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(player.playClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Atur suara' }));
    const click = screen.getByRole('switch', { name: 'Bunyi klik' });
    const music = screen.getByRole('switch', { name: 'Musik lo-fi' });
    expect(click).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(click);
    expect(click).toHaveAttribute('aria-checked', 'true');
    expect(music).toHaveAttribute('aria-checked', 'false'); // musik tidak ikut menyala
    expect(player.startMusic).not.toHaveBeenCalled();

    vi.mocked(player.playClick).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(player.playClick).toHaveBeenCalled();
  });

  it('volume musik bisa diatur dari panel', async () => {
    render(<App />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Putar Musik' })));
    fireEvent.click(screen.getByRole('button', { name: 'Atur suara' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Volume musik' }), { target: { value: '60' } });
    expect(settings.getSettings().musicVolume).toBeCloseTo(0.6);
    expect(player.setMusicVolume).toHaveBeenLastCalledWith(0.6);
  });

  it('keluar akun → musik berhenti', async () => {
    const { rerender } = render(<App />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Putar Musik' })));
    auth.student = null;
    rerender(<App />);
    expect(player.stopMusic).toHaveBeenCalled();
    expect(settings.getSettings().musicOn).toBe(false);
  });

  it('kepala layar materi punya tombol pengaturan suara; tanpa provider tidak tampil', () => {
    const { unmount } = render(
      <AudioProvider>
        <ScreenHeader title="Materi" onBack={() => {}} />
      </AudioProvider>,
    );
    expect(screen.getByRole('button', { name: 'Pengaturan suara' })).toBeInTheDocument();
    unmount();
    render(<ScreenHeader title="Materi" onBack={() => {}} />);
    expect(screen.queryByRole('button', { name: /Pengaturan suara/ })).not.toBeInTheDocument();
  });
});
