import type { MyState } from "./types";

/** The four stages of a player's game, shared by the progress bar and the bottom nav. */
export const stepNames = ["Draw", "Hide", "Find", "Claim"] as const;

export function stepsDone({ event, santa, hunter }: MyState): boolean[] {
  return [event.phase !== "setup", !!santa?.hidden_at, !!hunter?.found_at, !!hunter?.checked_in_at];
}
