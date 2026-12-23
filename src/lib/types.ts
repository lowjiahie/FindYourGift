export type Phase = "setup" | "hiding" | "hunting" | "ended";

export type EventInfo = {
  name: string;
  area?: string | null;
  budget?: string | null;
  phase: Phase;
  hunt_started_at?: string | null;
  hint2_after_min?: number;
  hint3_after_min?: number;
  /** When hiding-spot photos must be uploaded, e.g. "22/12/2026". */
  hide_by?: string | null;
};

export type SantaJob = {
  thread_id: string;
  recipient_number: number;
  recipient_wish?: string | null;
  /** Public code on the QR card the Santa hides. */
  tag_code: string;
  /** Private code the Santa writes on a sticky note on the gift under the tree. */
  private_code: string;
  /** Checklist steps the Santa ticked themself. */
  tasks: string[];
  note: string | null;
  hint2: string | null;
  hint3: string | null;
  has_spot_photo: boolean;
  hidden_at: string | null;
  hunter_level: number;
  found_at: string | null;
  checked_in_at: string | null;
  thanks: string | null;
  last_in: number | null;
};

export type HunterJob = {
  thread_id: string;
  level: number;
  note: string | null;
  hint2: string | null;
  hint3: string | null;
  has_photo_hint: boolean;
  santa_ready: boolean;
  found_at: string | null;
  /** Only once the hunter has found and scanned their own QR card. */
  private_code: string | null;
  checked_in_at: string | null;
  thanks: string | null;
  last_in: number | null;
};

export type MyState = {
  invited: boolean;
  is_admin: boolean;
  now?: string;
  event: EventInfo;
  me?: { name: string; number: number | null; wish?: string | null; draw_seen?: boolean };
  santa?: SantaJob | null;
  hunter?: HunterJob | null;
};

export type WallData = {
  event: EventInfo;
  now: string;
  total: number;
  hidden: number;
  found: number;
  checked_in: number;
  /** Gifts their Santa has ticked as under the tree. */
  at_tree?: number;
  /** Every check-in, newest first. */
  recent: { name: string; mine: boolean; checked_in_at: string; photo: string | null; thanks: string | null; seconds: number | null }[];
  fastest: { name: string; seconds: number } | null;
  most_clues: { hunter_number: number; count: number } | null;
  /** Every unboxing photo, newest first. */
  gift_photos?: { id: number; name: string; mine: boolean; photo: string; created_at: string }[];
};

export type HostRow = {
  id: string;
  name: string;
  email: string;
  number: number | null;
  joined: boolean;
  /** When the invitation email last went out, and why the last attempt failed. */
  invited_at: string | null;
  invite_error: string | null;
  added_at: string;
  is_me: boolean;
  hid_gift: boolean;
  /** Their own Santa job: clues not started, saved as a draft, or submitted (card hidden). */
  clues: "none" | "draft" | "submitted" | null;
  tasks: string[];
  has_wish: boolean;
  has_gift: boolean;
  gift_ready: boolean;
  level: number | null;
  found_at: string | null;
  checked_in_at: string | null;
  checkin_photo: string | null;
};
/** One wish on the wish tree. `id` is a per-viewer hash, never a participant id. */
export type TreeWish = { id: string; wish: string; mine: boolean };

export type Tab = "home" | "gift" | "hide" | "tree";
