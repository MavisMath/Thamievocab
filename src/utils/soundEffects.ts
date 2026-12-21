"use client";

export const SFX_STORAGE_KEY = "thamie_vocab_sfx_v1";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function isSfxEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SFX_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startTime: number,
  duration: number,
  type: OscillatorType = "sine",
  peakGain: number = 0.14
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      startTime + duration
    );
  }

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/** Tiếng "pop" nhẹ khi bấm nút hoặc chọn thẻ */
export function playClick() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 540, 820, ctx.currentTime, 0.055, "triangle", 0.09);
  } catch {
    // Ignore audio errors
  }
}

/** Hợp âm đi lên vui tai (C5 -> E5 -> G5) khi trả lời đúng */
export function playCorrect() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, idx) => {
      playTone(ctx, freq, freq, now + idx * 0.075, 0.2, "sine", 0.13);
    });
  } catch {
    // Ignore audio errors
  }
}

/** Âm trầm nhẹ nhàng (E4 -> C4) khi chọn sai */
export function playWrong() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playTone(ctx, 329.63, 311.13, now, 0.14, "triangle", 0.11); // E4
    playTone(ctx, 261.63, 246.94, now + 0.12, 0.22, "triangle", 0.12); // C4
  } catch {
    // Ignore audio errors
  }
}

/** Chuỗi fanfare chiến thắng rộn ràng khi hoàn thành 5 bước hoặc phiên ôn tập */
export function playLevelUp() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const fanfare = [
      { freq: 523.25, offset: 0, dur: 0.12 }, // C5
      { freq: 659.25, offset: 0.1, dur: 0.12 }, // E5
      { freq: 783.99, offset: 0.2, dur: 0.12 }, // G5
      { freq: 1046.5, offset: 0.32, dur: 0.35 }, // C6
      { freq: 783.99, offset: 0.32, dur: 0.35 }, // G5 harmony
    ];
    fanfare.forEach((n) => {
      playTone(ctx, n.freq, n.freq, now + n.offset, n.dur, "triangle", 0.13);
    });
  } catch {
    // Ignore audio errors
  }
}
