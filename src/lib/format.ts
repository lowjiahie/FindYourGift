export const num = (n: number | null | undefined) => (n == null ? "#--" : "#" + String(n).padStart(2, "0"));

export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const phaseLabel: Record<string, string> = {
  setup: "Waiting for the draw",
  hiding: "Hiding time",
  hunting: "Hunt in progress",
  ended: "Merry Christmas",
};
