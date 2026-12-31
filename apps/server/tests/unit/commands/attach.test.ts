import { describe, expect, it } from 'vitest';
import { attachChoices, pickerLines, type AttachChoice } from '../../../src/commands/attach.js';
import { m } from '../../../src/system/messages.js';
import type { PastSession, SessionMeta } from '../../../src/system/store.js';

// `workoffdesk attach` with no id: the sessions to pick from, the running ones and then the ended ones whose
// conversation can be gone on with.
const meta = (more: Partial<SessionMeta> = {}): SessionMeta => ({ title: 'project', kind: 'claude', cwd: '/tmp/project', createdAt: 1, ...more });
const past = (lastActivity: number, more: Partial<SessionMeta> = {}): PastSession => ({ ...meta({ claudeSessionId: 'c-' + lastActivity, ...more }), lastActivity });

describe('attachChoices', () => {
  it('lists the running sessions first, as tmux has them, then the ended ones, the latest first', () => {
    const choices = attachChoices(['live0002', 'live0001'], {
      sessions: { live0001: meta(), live0002: meta() },
      past: { past0001: past(100), past0002: past(300), past0003: past(200) },
    });
    expect(choices.map((c) => [c.id, c.ended])).toEqual([
      ['live0002', false],
      ['live0001', false],
      ['past0002', true],
      ['past0003', true],
      ['past0001', true],
    ]);
  });

  it('lists an ended Codex session, which goes on with its thread', () => {
    const choices = attachChoices([], { sessions: {}, past: { past0001: past(1, { kind: 'codex', claudeSessionId: undefined, codexThreadId: 't-1' }) } });
    expect(choices.map((c) => c.id)).toEqual(['past0001']);
  });

  it('leaves out an ended session with no conversation to go on with', () => {
    expect(attachChoices([], { sessions: {}, past: { past0001: past(1, { claudeSessionId: undefined }) } })).toEqual([]);
  });

  it('lists a session once when it runs again and is still kept as ended', () => {
    const choices = attachChoices(['same0001'], { sessions: { same0001: meta() }, past: { same0001: past(1) } });
    expect(choices.map((c) => [c.id, c.ended])).toEqual([['same0001', false]]);
  });

  it('lists a running session tmux has that the state does not know, with nothing to say of it', () => {
    expect(attachChoices(['live0001'], { sessions: {}, past: {} })).toEqual([{ id: 'live0001', meta: undefined, ended: false }]);
  });
});

// What is printed to pick from: what can be picked is seen at once above the question, the running sessions
// first, each on one line.
describe('pickerLines', () => {
  const live = (n: number, more: Partial<SessionMeta> = {}): AttachChoice => ({ id: `live${String(n).padStart(4, '0')}`, meta: meta(more), ended: false });
  const ended = (n: number, more: Partial<SessionMeta> = {}): AttachChoice => ({ id: `past${String(n).padStart(4, '0')}`, meta: meta(more), ended: true });
  const choices = [live(1), live(2), ...[1, 2, 3, 4, 5].map((n) => ended(n))];
  const numbered = (lines: string[]) => lines.flatMap((l) => /^\s*(\d+)\) (\S+)/.exec(l)?.slice(1, 3) ?? []);
  // The display width a terminal gives a line: two columns for a wide (CJK) character.
  const width = (l: string) => [...l].reduce((w, c) => w + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(c) ? 2 : 1), 0);

  it('lists them all, the ended ones under their heading, when the window cannot be measured', () => {
    const lines = pickerLines(choices, {}, '/home/me');
    expect(numbered(lines)).toEqual(['1', 'live0001', '2', 'live0002', '3', 'past0001', '4', 'past0002', '5', 'past0003', '6', 'past0004', '7', 'past0005']);
    expect(lines[2]).toBe(m.cli.endedHeading);
    expect(lines).not.toContain(m.cli.moreEnded(0));
  });

  it('lists as many of the latest ended ones as the window holds with the question, saying how many more there are', () => {
    const lines = pickerLines(choices, { rows: 8, cols: 200 }, '/home/me');
    expect(lines.length).toBe(8 - 1);
    expect(numbered(lines)).toEqual(['1', 'live0001', '2', 'live0002', '3', 'past0001', '4', 'past0002', '5', 'past0003']);
    expect(lines.at(-1)).toBe(m.cli.moreEnded(2));
  });

  it('lists every running session even when they alone do not fit', () => {
    const lines = pickerLines([live(1), live(2), live(3), ended(1)], { rows: 3, cols: 200 }, '/home/me');
    expect(numbered(lines)).toEqual(['1', 'live0001', '2', 'live0002', '3', 'live0003']);
    expect(lines.at(-1)).toBe(m.cli.moreEnded(1));
  });

  it('has no heading when nothing has ended, and no word of more when all fit', () => {
    expect(pickerLines([live(1)], { rows: 40, cols: 200 }, '/home/me')).toEqual([expect.stringMatching(/^1\) live0001/)]);
    const lines = pickerLines([live(1), ended(1)], { rows: 40, cols: 200 }, '/home/me');
    expect(lines).toEqual([expect.stringMatching(/^1\) live0001/), m.cli.endedHeading, expect.stringMatching(/^2\) past0001/)]);
  });

  it('lists them all when asked to, whatever the window', () => {
    expect(numbered(pickerLines(choices, { rows: 4, cols: 200 }, '/home/me', true)).length).toBe(14);
  });

  it.each([
    ['a long folder', { cwd: `/home/me/${'deep/'.repeat(40)}project` }],
    ['a title in wide characters', { title: '微信文章中的自我定位微信文章中的自我定位' }],
  ])('keeps each to one line of the window with %s', (_, more) => {
    const lines = pickerLines([live(1, more), ended(1, more)], { rows: 40, cols: 40 }, '/home/me');
    for (const l of lines) expect(width(l)).toBeLessThanOrEqual(40);
    expect(lines[0]).toMatch(/^1\) live0001 .*…$/);
  });

  it('shows the home folder as ~', () => {
    expect(pickerLines([live(1, { cwd: '/home/me/Projects/app' })], {}, '/home/me')[0]).toBe('1) live0001  project  ~/Projects/app');
  });
});
