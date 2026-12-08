import { num } from "./format";
import type { HostRow, MyState, Tab } from "./types";

export type TaskKey = "bought" | "labeled" | "printed" | "at_tree";

export type Step = {
  key: string;
  label: string;
  /** Short name for the host's list. */
  short: string;
  done: boolean;
  /** Ticked by hand; otherwise the app knows by itself. */
  manual?: TaskKey;
  /** Where to go to do it, and optionally the id of the field to jump to there. */
  tab?: Tab;
  target?: string;
  optional?: boolean;
};

/** A Santa's jobs before the hunt, in the order they're usually done. */
function santaSteps(o: {
  recipient: number | null; privateCode?: string; tasks: string[]; hasWish: boolean;
  cluesWritten: boolean; submitted: boolean;
}): Step[] {
  const R = num(o.recipient);
  const t = (k: TaskKey) => o.tasks.includes(k);
  return [
    { key: "wish", short: "Wish", label: "Write your own wish for your Santa", done: o.hasWish, tab: "home", target: "wish" },
    { key: "bought", short: "Bought", label: `Buy a gift for ${R}`, done: t("bought"), manual: "bought" },
    { key: "labeled", short: "Code on gift", label: `Write your private code${o.privateCode ? ` ${o.privateCode}` : ""} on a sticky note and stick it on the gift`, done: t("labeled"), manual: "labeled" },
    { key: "printed", short: "QR collected", label: `Collect the public QR code marked ${R} and a sticker from the host`, done: t("printed"), manual: "printed" },
    { key: "clues", short: "Clues", label: "Write your clues: the riddle note and 2 hints", done: o.cluesWritten, tab: "hide" },
    { key: "hidden", short: "Card hidden", label: "Hide the QR card, take a photo of the spot and submit", done: o.submitted, tab: "hide" },
    { key: "at_tree", short: "Gift at tree", label: "Put the gift under the Christmas tree", done: t("at_tree"), manual: "at_tree" },
  ];
}

/** The player's whole checklist for where the event is now. */
export function playerChecklist(state: MyState): { santa: Step[]; hunter: Step[] } {
  const { santa, hunter, me, event } = state;
  if (!santa || event.phase === "setup") return { santa: [], hunter: [] };
  const santaList = santaSteps({
    recipient: santa.recipient_number, privateCode: santa.private_code, tasks: santa.tasks ?? [],
    hasWish: !!me?.wish, cluesWritten: !!(santa.note && santa.hint2 && santa.hint3), submitted: !!santa.hidden_at,
  });
  const hunterList: Step[] = event.phase === "hiding" || !hunter ? [] : [
    { key: "found", short: "QR found", label: "Find the public QR code and scan it for your private code", done: !!hunter.found_at, tab: "gift" },
    { key: "claimed", short: "Claimed", label: "Find the gift with that private code at the tree, type it in + snap a photo", done: !!hunter.checked_in_at, tab: "tree" },
    { key: "thanks", short: "Thanks", label: "Send your Santa a thank-you", done: !!hunter.thanks, tab: "tree", optional: true },
  ];
  // The wish can only change before the hunt.
  if (event.phase !== "hiding") santaList.splice(0, 1);
  return { santa: santaList, hunter: hunterList };
}

/** What the host sees for one person's Santa job. */
export function hostChecklist(r: HostRow): Step[] {
  return santaSteps({
    recipient: null, tasks: r.tasks ?? [], hasWish: r.has_wish,
    cluesWritten: r.clues === "submitted", submitted: r.clues === "submitted",
  });
}
