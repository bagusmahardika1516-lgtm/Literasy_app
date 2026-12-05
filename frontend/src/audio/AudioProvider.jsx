// Penghubung React ↔ pemutar suara (ADR-026).
// - Suara hanya aktif untuk siswa yang sudah masuk; halaman masuk tidak pernah berbunyi, keluar = musik berhenti.
// - Musik tetap berjalan saat pindah halaman (satu AudioContext untuk seluruh aplikasi, di luar router).
// - Bunyi klik dipasang sebagai satu pendengar global: fungsi tombol tidak berubah sama sekali.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useAuth } from '../features/auth/AuthProvider.jsx';
import * as player from './player.js';
import { getSettings, setSettings, subscribe } from './settings.js';

const AudioCtx = createContext(null);

// Elemen yang "ditekan" → bunyi klik (bila diaktifkan). Slider volume tidak berbunyi.
const CLICKABLE = 'button, a[href], [role="radio"], [role="switch"], [role="button"], input[type="checkbox"]';

export function AudioProvider({ children }) {
  const { student } = useAuth();
  const settings = useSyncExternalStore(subscribe, getSettings);
  const [status, setStatus] = useState(/** @type {'idle'|'loading'|'error'} */ ('idle'));
  const supported = player.isAudioSupported();
  const active = Boolean(student);

  // Keluar akun → musik berhenti (halaman masuk tanpa musik)
  useEffect(() => {
    if (active) return;
    player.stopMusic();
    setSettings({ musicOn: false });
    setStatus('idle');
  }, [active]);

  useEffect(() => {
    if (settings.musicOn) player.setMusicVolume(settings.musicVolume);
  }, [settings.musicOn, settings.musicVolume]);

  useEffect(() => {
    if (!active || !settings.clickOn || !supported) return undefined;
    function onClick(e) {
      const el = e.target instanceof Element ? e.target.closest(CLICKABLE) : null;
      if (el && !el.matches(':disabled')) player.playClick();
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [active, settings.clickOn, supported]);

  useEffect(() => {
    const onVis = () => player.onVisibility(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  /** Dipanggil langsung dari onClick tombol (syarat autoplay browser). */
  const setMusic = useCallback((on) => {
    if (!on) {
      player.stopMusic();
      setSettings({ musicOn: false });
      setStatus('idle');
      return;
    }
    setSettings({ musicOn: true });
    setStatus('loading');
    const startVolume = getSettings().musicVolume;
    player
      .startMusic(startVolume)
      .then(() => {
        // Volume diubah selama musik disiapkan → terapkan nilai terbaru
        const v = getSettings().musicVolume;
        if (v !== startVolume) player.setMusicVolume(v);
        setStatus('idle');
      })
      .catch(() => {
        setSettings({ musicOn: false });
        setStatus('error');
      });
  }, []);

  const setClick = useCallback((on) => {
    setSettings({ clickOn: on });
    if (on) player.playClick(); // contoh bunyi saat dinyalakan
  }, []);

  const setVolume = useCallback((v) => setSettings({ musicVolume: v }), []);

  const value = useMemo(
    () => ({ settings, status, supported, setMusic, setClick, setVolume }),
    [settings, status, supported, setMusic, setClick, setVolume],
  );
  return <AudioCtx.Provider value={value}>{children}</AudioCtx.Provider>;
}

/** Null bila di luar <AudioProvider> (mis. tes komponen) — komponen suara lalu tidak tampil. */
export function useAudio() {
  return useContext(AudioCtx);
}
