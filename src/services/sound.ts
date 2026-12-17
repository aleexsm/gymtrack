/**
 * Aviso sonoro generado con Web Audio API (sin archivos externos).
 * iOS solo permite audio tras un gesto del usuario: `unlockAudio` se llama
 * en el primer toque. Si iOS está en silencio o la app en segundo plano,
 * el sonido puede no reproducirse: no se garantiza.
 */
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  return ctx;
}

export function unlockAudio(): void {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  // Un buffer silencioso «desbloquea» el audio en iOS.
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
}

export function playChime(): void {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  const now = c.currentTime;
  const notes = [880, 1174.66, 1567.98];
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    const t = now + i * 0.16;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.5);
  });
}

export function vibrate(pattern: number[] = [200, 100, 200]): void {
  // La API Vibration no existe en Safari iOS; en otros navegadores funciona.
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}
