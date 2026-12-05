// Penghubung React ↔ pemutar suara (ADR-026, ADR-027: tiga pilihan musik).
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

  /** Putar/ganti lagu. Dipanggil langsung dari onClick tombol (syarat autoplay browser). */
  const play = useCallback((trackId) => {
    setSettings({ musicOn: true, track: trackId });
    setStatus('loading');
    const startVolume = getSettings().musicVolume;
    const stillWanted = () => getSettings().musicOn && getSettings().track === trackId;
    player
      .startMusic(startVolume, trackId)
      .then(() => {
        if (!stillWanted()) return; // sudah diganti/dihentikan selama disiapkan
        // Volume diubah selama musik disiapkan → terapkan nilai terbaru
        const v = getSettings().musicVolume;
        if (v !== startVolume) player.setMusicVolume(v);
        setStatus('idle');
      })
      .catch(() => {
        if (!stillWanted()) return;
        setSettings({ musicOn: false });
        setStatus('error');
      });
  }, []);

  const setMusic = useCallback(
    (on) => {
      if (on) {
        play(getSettings().track);
        return;
      }
      player.stopMusic();
      setSettings({ musicOn: false });
      setStatus('idle');
    },
    [play],
  );

  /** @param {string} id lagu dari tracks.js, atau 'none' = tanpa musik */
  const chooseTrack = useCallback((id) => (id === 'none' ? setMusic(false) : play(id)), [play, setMusic]);

  const setClick = useCallback((on) => {
    setSettings({ clickOn: on });
    if (on) player.playClick(); // contoh bunyi saat dinyalakan
  }, []);

  const setVolume = useCallback((v) => setSettings({ musicVolume: v }), []);

  const value = useMemo(
    () => ({ settings, status, supported, setMusic, chooseTrack, setClick, setVolume }),
    [settings, status, supported, setMusic, chooseTrack, setClick, setVolume],
  );
  return <AudioCtx.Provider value={value}>{children}</AudioCtx.Provider>;
}

/** Null bila di luar <AudioProvider> (mis. tes komponen) — komponen suara lalu tidak tampil. */
export function useAudio() {
  return useContext(AudioCtx);
}
