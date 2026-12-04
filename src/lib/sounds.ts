/* ────────────────────────────────────────────────────────────────
   StockPilot — alert sounds (Web Audio API, no audio files needed,
   works offline / PWA). Two distinct cues:
   • playStockOutSound  → urgent descending double-beep (a material hit 0)
   • playNewOrderSound  → pleasant two-tone ding (new material request)
   Browsers require a user gesture before audio can start: primeAudio()
   is bound to the first pointerdown/keydown by SoundAlerts.
   Mute state persists in localStorage ("stockpilot-sound").
   ──────────────────────────────────────────────────────────────── */

let ctx: AudioContext | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Call once on the first user gesture so later programmatic sounds are allowed. */
export function primeAudio() {
  ensureCtx();
}

export const SOUND_KEY = "stockpilot-sound";

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {}
}

function tone(ac: AudioContext, freq: number, start: number, dur: number, type: OscillatorType, gain: number) {
  const t0 = ac.currentTime + start;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** نفق مادة — نغمتان هابطتان حادتان (D5 → G#4) */
export function playStockOutSound() {
  const ac = ensureCtx();
  if (!ac || ac.state !== "running") return;
  tone(ac, 587.33, 0, 0.2, "square", 0.07);
  tone(ac, 415.3, 0.24, 0.32, "square", 0.07);
}

/** طلب مادة جديد — نغمتان صاعدتان لطيفتان (G5 → C6) */
export function playNewOrderSound() {
  const ac = ensureCtx();
  if (!ac || ac.state !== "running") return;
  tone(ac, 783.99, 0, 0.18, "sine", 0.1);
  tone(ac, 1046.5, 0.2, 0.34, "sine", 0.1);
}
