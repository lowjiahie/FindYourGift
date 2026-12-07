import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

test("closing a QR dialog survives fresh polling objects; manual reopening still works", () => {
  const states = [];
  const effects = [];
  let stateIndex = 0;
  let effectIndex = 0;
  let pending = [];
  const react = {
    useState: (initial) => {
      const index = stateIndex++;
      if (!(index in states)) states[index] = initial;
      return [states[index], (value) => { states[index] = value; }];
    },
    useEffect: (callback, deps) => {
      const index = effectIndex++;
      if (!effects[index] || deps.some((dep, i) => !Object.is(dep, effects[index][i]))) pending.push(callback);
      effects[index] = deps;
    },
  };
  const jsx = (type, props) => ({ type, props });
  const ui = Object.fromEntries(["Button", "Field"].map((name) => [name, name]));
  const { GiftTab } = loadSource("../../src/components/play/GiftTab.tsx", {
    react, "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    "@/lib/format": { clock: String, num: String }, "@/lib/supabase": {},
    "@/components/Chat": { Chat: "Chat" }, "@/components/ui": ui,
    "@/components/Festive": { Celebrate: "Celebrate" },
    "@/lib/useAuthedPhoto": { useAuthedPhoto: () => ({ src: null, failed: false }) },
    "@/components/Scanner": { Scanner: "Scanner", codeFromScan: String },
    "lucide-react": new Proxy({}, { get: (_, name) => name }),
    "./Bits": { Chip: "Chip", HintLadder: "HintLadder" },
  });
  const props = {
    state: { event: { phase: "hunting", hunt_started_at: null }, hunter: {
      thread_id: "gift", found_at: null, checked_in_at: null, level: 1,
    }, me: { number: 2 } },
    initialCode: "WRONG-123", now: 0, go() {}, async refresh() {},
  };
  function render() {
    stateIndex = effectIndex = 0;
    pending = [];
    const result = GiftTab(props);
    for (const effect of pending) effect();
    return result;
  }
  function find(node, matches) {
    if (!node || typeof node !== "object") return null;
    if (matches(node)) return node;
    const children = node.props?.children;
    for (const child of Array.isArray(children) ? children.flat() : [children]) {
      const match = find(child, matches);
      if (match) return match;
    }
    return null;
  }
  const isSheet = (node) => typeof node.type === "function" && node.type.name === "FoundSheet";
  render();
  const sheet = find(render(), isSheet);
  assert.ok(sheet, "scanned code opens the sheet");
  sheet.props.onClose();
  props.state = { ...props.state, hunter: { ...props.state.hunter } };
  render();
  assert.equal(find(render(), isSheet), null, "polling does not reopen a dismissed sheet");
  const manual = find(render(), (node) => node.type === "Button" && node.props.variant === "gold");
  manual.props.onClick();
  assert.ok(find(render(), isSheet), "the player can still open the sheet manually");
});
