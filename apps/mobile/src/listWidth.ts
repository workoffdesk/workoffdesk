import type { KeyValue } from '@workoffdesk/client/base/platform';

const KEY = 'workoffdesk.list-width';
// Less than this far is a tap, not a drag; two taps less than DOUBLE_TAP_MS apart are a double tap.
const TAP_SLOP = 3;
const DOUBLE_TAP_MS = 300;

// The width the session list beside the page was dragged to, or null for the width it takes itself (split.ts):
// followed while dragging, kept on the phone once let go.
export function createListWidth(storage: KeyValue) {
  const kept = Number(storage.getItem(KEY));
  let width: number | null = Number.isFinite(kept) && kept > 0 ? kept : null;
  const listeners = new Set<() => void>();
  let lastTap = -Infinity;
  const set = (w: number | null) => {
    width = w;
    for (const l of listeners) l();
  };
  const drop = () => {
    lastTap = -Infinity;
    try {
      if (width !== null) storage.setItem(KEY, String(width));
    } catch {
      // kept for this run only
    }
  };
  const reset = () => {
    set(null);
    try {
      storage.removeItem(KEY);
    } catch {
      // forgotten for this run only
    }
  };
  return {
    current: () => width,
    drag: (w: number) => set(Math.round(w)),
    drop,
    reset,
    // The line let go of, moved this far since it was touched, at this time (ms): a drag keeps the width, a
    // double tap puts the list back at its own.
    letGo: (moved: number, at: number) => {
      if (Math.abs(moved) >= TAP_SLOP) return drop();
      if (at - lastTap < DOUBLE_TAP_MS) return reset();
      lastTap = at;
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
