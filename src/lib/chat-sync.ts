/** Merge live events with paginated history, including gaps after reconnect. */
export function createMessageSync<T extends { id: number }>(
  fetchPage: (after: number) => Promise<T[]>,
  publish: (messages: T[]) => void,
  onError: (error: unknown) => void,
  pageSize = 200,
) {
  const messages = new Map<number, T>();
  let cursor = 0; // Only fetched history advances this; live events can skip IDs.
  let active = true;
  let running = false;
  let requested = false;
  let failed = false;

  function add(batch: T[]) {
    if (!active) return;
    for (const message of batch) messages.set(message.id, message);
    publish([...messages.values()].sort((a, b) => a.id - b.id));
  }

  async function refresh(): Promise<void> {
    if (!active) return;
    if (running) { requested = true; return; }
    running = true;
    try {
      do {
        requested = false;
        let page: T[];
        do {
          page = await fetchPage(cursor);
          if (!active) return;
          add(page);
          for (const message of page) cursor = Math.max(cursor, message.id);
        } while (page.length >= pageSize);
      } while (requested && active);
      if (active && failed) { failed = false; onError(null); }
    } catch (error) {
      if (active) { failed = true; onError(error); }
    } finally {
      running = false;
    }
  }

  return { add, refresh, stop: () => { active = false; messages.clear(); } };
}
