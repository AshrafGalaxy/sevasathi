import type { Language } from "./types";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx) {
    // Play a tiny silent tick to unlock iOS/Chrome audio context
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function playTone(freq: number, durationSec: number, delaySec = 0, type: OscillatorType = "sine", volume = 0.25): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const startAt = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  gain.gain.setValueAtTime(0.001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + durationSec + 0.02);
}

export function playReminderChime(): void {
  playTone(523.25, 0.22, 0, "triangle", 0.28); // C5
  playTone(659.25, 0.22, 0.2, "triangle", 0.28); // E5
  playTone(783.99, 0.35, 0.4, "triangle", 0.3); // G5
}

export function playCountdownBeep(): void {
  playTone(880, 0.14, 0, "square", 0.14);
}

export function playAlertSentTone(): void {
  playTone(660, 0.18, 0, "sine", 0.24);
  playTone(880, 0.26, 0.18, "sine", 0.24);
}

export function playSuccessTone(): void {
  playTone(587.33, 0.14, 0, "sine", 0.2);
  playTone(880, 0.24, 0.14, "sine", 0.22);
}

export function speakText(text: string, lang: Language): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLocale = lang === "hi" ? "hi-IN" : lang === "bn" ? "bn-IN" : "en-IN";
    utterance.lang = targetLocale;
    utterance.rate = 0.92;
    utterance.pitch = 1.0;

    const voices = synth.getVoices();
    const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
    const prefixVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (exactVoice) utterance.voice = exactVoice;
    else if (prefixVoice) utterance.voice = prefixVoice;

    synth.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}
