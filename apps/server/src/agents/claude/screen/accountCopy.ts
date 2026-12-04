import type { Choices } from './choices.js';
import type { ClaudeScreen } from './screen.js';

// Claude Code asks before going on with a conversation started on another account than the one it runs on now:
// exit, change login, or copy it to this account. The copy is confirmed in a second dialog, and goes on under a new
// session id while the original stays with the account that started it.
const ELSEWHERE = /^This session belongs to another account$/m;
const COPY = /^Copy to \S+ and continue$/;
const CONFIRM = /^Copy this session to \S+\?$/m;
const CONTINUE = /^Continue$/;

// The option that goes on with the copy, in whichever of the two dialogs is up; null for anything else.
export function copyOffer(c: Choices | null): number | null {
  if (!c) return null;
  const take = ELSEWHERE.test(c.context) ? COPY : CONFIRM.test(c.context) ? CONTINUE : null;
  const i = take ? c.options.findIndex((o) => take.test(o.label)) : -1;
  return i < 0 ? null : i;
}

// A session moved to the account in use goes on there as a copy: both dialogs are answered as they come up, looked
// for every lookMs for at most maxMs. Each is answered once, and only while it is still on screen. True once the copy
// is confirmed; false when it was not asked for in time.
export async function goOnAsCopy(screen: ClaudeScreen, name: string, o = { lookMs: 500, maxMs: 30_000 }): Promise<boolean> {
  let copied = false;
  for (let waited = 0; waited <= o.maxMs; waited += o.lookMs) {
    const c = await screen.choices(name).catch(() => null);
    const i = copyOffer(c);
    const confirming = !!c && CONFIRM.test(c.context);
    if (c && i !== null && (confirming || !copied) && (await screen.choose(name, i, c.options[i].label))) {
      if (confirming) return true;
      copied = true;
    }
    await new Promise((r) => setTimeout(r, o.lookMs));
  }
  return false;
}
