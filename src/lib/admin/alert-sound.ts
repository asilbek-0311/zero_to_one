/**
 * Short, unobtrusive two-tone chime for incoming online booking requests
 * (SPEC §6.3). Uses Web Audio so no external audio file is needed; safely
 * no-ops when the browser blocks autoplay before user interaction.
 */
let sharedContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedContext) sharedContext = new Ctor();
  return sharedContext;
}

export function playRequestChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);

    const start = ctx.currentTime;
    const notes = [
      { freq: 587.33, offset: 0, duration: 0.14 }, // D5
      { freq: 880.0, offset: 0.13, duration: 0.22 }, // A5
    ];
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, start + note.offset);
      gain.gain.setValueAtTime(0.0001, start + note.offset);
      gain.gain.exponentialRampToValueAtTime(0.08, start + note.offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.offset + note.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + note.offset);
      osc.stop(start + note.offset + note.duration + 0.02);
    }
  } catch {
    // Autoplay blocked or unsupported environment: toast is still visible.
  }
}
