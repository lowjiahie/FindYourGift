"use client";

import { createContext, useContext } from "react";
import type { TreeWish } from "./types";

export type DemoMsg = { id: number; role: "santa" | "hunter" | "host" | "system"; body: string; created_at: string };

/**
 * Demo mode for the host's walkthrough on the big screen. When set, the player
 * components show this made-up data instead of reading or writing the database.
 */
export type DemoData = {
  /** Chat messages by thread id. */
  messages: Record<string, DemoMsg[]>;
  /** Picture shown for every private photo (hiding spot). */
  photo: string;
  wishes: TreeWish[];
};

export const DemoContext = createContext<DemoData | null>(null);

export function useDemo(): DemoData | null {
  return useContext(DemoContext);
}
