export type Phase = "setup" | "hiding" | "hunting" | "ended";

export type EventInfo = {
  name: string;
  area?: string | null;
  budget?: string | null;
  phase: Phase;
  hunt_started_at?: string | null;
  hint2_after_min?: number;
  hint3_after_min?: number;
};

export type SantaJob = {
  thread_id: string;
  recipient_number: number;
  recipient_wish?: string | null;
  tag_code: string;
  note: string | null;
  hint2: string | null;
  hint3: string | null;
  has_spot_photo: boolean;
  hidden_at: string | null;
  hunter_level: number;
  found_at: string | null;
  checked_in_at: string | null;
  thanks: string | null;
};

export type HunterJob = {
  thread_id: string;
  level: number;
  note: string | null;
  hint2: string | null;
  hint3: string | null;
  santa_ready: boolean;
  found_at: string | null;
  checked_in_at: string | null;
  thanks: string | null;
};

export type MyState = {
  invited: boolean;
  is_admin: boolean;
  now?: string;
  event: EventInfo;
  me?: { name: string; number: number | null; wish?: string | null };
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
  recent: { name: string; number: number; checked_in_at: string; photo: string | null; thanks: string | null; seconds: number | null }[];
  fastest: { name: string; number: number; seconds: number } | null;
  most_clues: { hunter_number: number; count: number } | null;
};

export type HostRow = {
  id: string;
  name: string;
  email: string;
  number: number | null;
  joined: boolean;
  is_me: boolean;
  hid_gift: boolean;
  has_gift: boolean;
  gift_ready: boolean;
  level: number | null;
  found_at: string | null;
  checked_in_at: string | null;
  checkin_photo: string | null;
};
export type Tab = "home" | "gift" | "hide" | "tree";
