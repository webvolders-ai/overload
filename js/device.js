// Geluid, scherm aan houden en bestanden delen
let ac = null, lock = null, want = false;
export function unlockAudio() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); if (navigator.audioSession) navigator.audioSession.type = 'transient'; }
    if (ac.state !== 'running') ac.resume();
  } catch { /* geen geluid beschikbaar */ }
}
export function beep(soort) {
  if (!ac) return;
  try {
    const t = ac.currentTime;
    (soort === 'kort' ? [0] : soort === 'start' ? [0.001] : [0, 0.22, 0.44]).forEach((d, i) => {
      if (soort === 'start') i = 2;
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = i === 2 ? 1175 : 880; o.type = 'triangle';
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.5, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + (i === 2 ? 0.4 : 0.17));
      o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + 0.45);
    });
  } catch { /* geen geluid beschikbaar */ }
}
export async function keepAwake(on) {
  want = on;
  if (!on) { try { await lock?.release(); } catch { /* al los */ } lock = null; return; }
  if (lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try { const l = await navigator.wakeLock.request('screen'); if (!want) { l.release(); return; } lock = l; l.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && want) keepAwake(true); });

// Geeft true als het bestand is gedeeld of gedownload, false als de gebruiker afbrak
export async function shareFile(name, text, type) {
  const file = new File([text], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  return true;
}
