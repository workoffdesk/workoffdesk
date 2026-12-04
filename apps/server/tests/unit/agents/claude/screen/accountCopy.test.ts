import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { copyOffer, goOnAsCopy } from '../../../../../src/agents/claude/screen/accountCopy.js';
import { parseChoices } from '../../../../../src/agents/claude/screen/choices.js';
import { ClaudeScreen } from '../../../../../src/agents/claude/screen/screen.js';
import type { Tmux } from '../../../../../src/system/tmux.js';

// A conversation started on another account than the one its Claude now runs on is asked about before it goes
// on; a session moved to the account in use goes on there, as a copy.
const screenOf = (name: string) => readFileSync(new URL(`../../../../fixtures/screens/${name}.txt`, import.meta.url), 'utf8');
const ELSEWHERE = screenOf('account-elsewhere');
const CONFIRM = screenOf('account-copy-confirm');
const QUESTION = screenOf('ask-user-question');
const TRUST = screenOf('trust-folder');
const IDLE = screenOf('idle-input');
const UP = '\x1b[A';
const DOWN = '\x1b[B';

// Shows the screens in turn, one per read of the screen, the last one from then on; `sent` is the keys sent.
const tmuxShowing = (...screens: string[]) => {
  const sent: string[] = [];
  let reads = 0;
  const t = {
    sent,
    screen: async () => screens[Math.min(reads++, screens.length - 1)],
    leaveCopyMode: async () => {},
    sendRaw: async (_: string, keys: string) => void sent.push(keys),
  };
  return t;
};
const fast = { lookMs: 1, maxMs: 40 };

describe('copyOffer', () => {
  it('takes the copy to the account in use, then confirms it', () => {
    const asked = parseChoices(ELSEWHERE);
    expect(asked?.options.map((o) => o.label)).toEqual(['Exit Claude Code', 'Change login', 'Copy to someone@example.com and continue']);
    expect(copyOffer(asked)).toBe(2);
    const confirm = parseChoices(CONFIRM);
    expect(confirm?.options.map((o) => o.label)).toEqual(['Continue', 'Go Back']);
    expect(copyOffer(confirm)).toBe(0);
  });

  it.each([
    ['a question Claude asks', QUESTION],
    ['trust this folder?', TRUST],
    ['the prompt', IDLE],
  ])('leaves anything else alone: %s', (_, screen) => {
    expect(copyOffer(parseChoices(screen))).toBeNull();
  });

  it('leaves the dialog alone when it offers no copy', () => {
    const noCopy = ELSEWHERE.replace(/^\s*Copy to .*$/m, '');
    expect(parseChoices(noCopy)).not.toBeNull();
    expect(copyOffer(parseChoices(noCopy))).toBeNull();
  });
});

describe('goOnAsCopy', () => {
  it('answers both steps with the keys that reach them, and is done', async () => {
    const t = tmuxShowing(IDLE, ELSEWHERE, ELSEWHERE, CONFIRM, CONFIRM, IDLE);
    expect(await goOnAsCopy(new ClaudeScreen(t as unknown as Tmux, 80), 's', fast)).toBe(true);
    expect(t.sent).toEqual([`${DOWN}${DOWN}\r`, `${UP}\r`]);
  });

  it('a dialog still on screen after its answer is not answered twice', async () => {
    const t = tmuxShowing(ELSEWHERE, ELSEWHERE, ELSEWHERE, ELSEWHERE, CONFIRM, CONFIRM, IDLE);
    expect(await goOnAsCopy(new ClaudeScreen(t as unknown as Tmux, 80), 's', fast)).toBe(true);
    expect(t.sent).toEqual([`${DOWN}${DOWN}\r`, `${UP}\r`]);
  });

  it('sends nothing to a session that is not asked, and gives up in time', async () => {
    const t = tmuxShowing(IDLE, QUESTION, TRUST);
    expect(await goOnAsCopy(new ClaudeScreen(t as unknown as Tmux, 80), 's', fast)).toBe(false);
    expect(t.sent).toEqual([]);
  });

  it('sends nothing when the screen moves on between the look and the keys', async () => {
    const t = tmuxShowing(ELSEWHERE, IDLE);
    expect(await goOnAsCopy(new ClaudeScreen(t as unknown as Tmux, 80), 's', fast)).toBe(false);
    expect(t.sent).toEqual([]);
  });

  it('gives up when the screen cannot be read', async () => {
    const t = { screen: async () => Promise.reject(new Error('no such session')), leaveCopyMode: async () => {}, sendRaw: async () => {} };
    expect(await goOnAsCopy(new ClaudeScreen(t as unknown as Tmux, 80), 's', fast)).toBe(false);
  });
});
