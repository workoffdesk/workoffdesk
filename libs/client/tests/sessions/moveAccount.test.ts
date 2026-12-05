import { t } from '@workoffdesk/i18n';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type Api, type ClaudeStatus } from '../../src/base/api';
import { emptyView, type JournalItem, type SessionView } from '../../src/journal/journalRows';
import type { ClaudeAccount, ClaudeAccounts } from '../../src/mac/macPage';
import type { ChatItem, OnScreen } from '../../src/model/chat';
import { accountsToMoveTo, createAccountMove, limitStopped, moveOptionLine } from '../../src/sessions/moveAccount';

const account = (id: string, email: string, o: Partial<ClaudeAccount> = {}): ClaudeAccount => ({
  id,
  folder: id ? id.replace('/Users/me', '~') : '~/.claude',
  email,
  signedIn: true,
  ready: true,
  shared: true,
  limits: null,
  ...o,
});
const OWN = account('', 'own@example.com');
const WORK = account('/Users/me/.claude-work', 'work@example.com');
const view = (accounts: ClaudeAccount[], inUse = ''): ClaudeAccounts => ({ accounts, inUse, picked: false, elsewhere: 0, moving: 0 });
const ids = (as: ClaudeAccount[]) => as.map((a) => a.id);

describe('accountsToMoveTo', () => {
  it('offers the accounts other than the one the session runs on', () => {
    expect(ids(accountsToMoveTo(view([OWN, WORK]), 'own@example.com'))).toEqual([WORK.id]);
    expect(ids(accountsToMoveTo(view([OWN, WORK]), 'work@example.com'))).toEqual([OWN.id]);
  });

  it('leaves out another folder of the same account, whose limit is the same', () => {
    const again = account('/Users/me/.claude-again', 'own@example.com');
    expect(ids(accountsToMoveTo(view([OWN, again, WORK]), 'own@example.com'))).toEqual([WORK.id]);
  });

  it('takes a session whose account is not known as running on the one in use', () => {
    expect(ids(accountsToMoveTo(view([OWN, WORK], WORK.id), undefined))).toEqual([OWN.id]);
  });

  it.each<[string, Partial<ClaudeAccount>]>([
    ['signed out', { signedIn: false }],
    ['not set up', { ready: false }],
    ['keeping its conversations apart', { shared: false }],
  ])('leaves out one %s, which cannot be picked', (_, o) => {
    expect(accountsToMoveTo(view([OWN, account(WORK.id, WORK.email, o)]), 'own@example.com')).toEqual([]);
  });

  it('offers none on a Mac with one account', () => {
    expect(accountsToMoveTo(view([OWN]), undefined)).toEqual([]);
  });
});

describe('moveOptionLine', () => {
  it('says the folder alone of an account whose usage was never seen', () => {
    expect(moveOptionLine(WORK)).toBe('~/.claude-work');
  });

  it('says the folder and the usage last seen', () => {
    const seen = { ...WORK, limits: { fiveHour: { used: 40 }, at: Date.now() } };
    expect(moveOptionLine(seen)).toMatch(/^~\/\.claude-work · .+/);
  });
});

const items = (...list: ChatItem[]): JournalItem[] => list.map((i, pos) => ({ ...i, itemId: `i${pos}`, pos, conv: 'c' }));
const asked: ChatItem = { k: 'user', text: 'go', at: '2026-10-09T10:00:00Z' };
const hit: ChatItem = { k: 'note', event: { e: 'failed', limit: true }, detail: "You've hit your weekly limit" };
const stopped = (over: { items?: ChatItem[]; status?: ClaudeStatus; queued?: number; screen?: Partial<OnScreen> } = {}) => {
  const view: SessionView = { ...emptyView, synced: true, items: items(...(over.items ?? [asked, hit])), screen: { choices: null, panel: null, ...over.screen } };
  return limitStopped({ view, status: over.status ?? 'idle', queued: over.queued ?? 0 });
};

describe('limitStopped', () => {
  it('is the chat stopped, last, on a limit', () => {
    expect(stopped()).toBe(true);
  });

  it.each<[string, Parameters<typeof stopped>[0]]>([
    ['a limit gone on from', { items: [asked, hit, asked] }],
    ['another failure', { items: [asked, { k: 'note', event: { e: 'failed' }, detail: 'x' }] }],
    ['a chat with nothing in it', { items: [] }],
    ['while Claude works again', { status: 'working' }],
    ['while a message waits to go', { queued: 1 }],
    ['while a panel is open', { screen: { panel: { title: 'Model', body: '', hint: '' } } }],
  ])('is not %s', (_, over) => {
    expect(stopped(over)).toBe(false);
  });
});

// A Mac with two accounts whose sessions run on the default; what each call to it was. refuse: what the Mac
// says when the session s1 is asked to move; failOthers: the move of the other sessions fails.
type Mac = { refuse?: string; failOthers?: boolean };
// What was asked of the Mac, with what it was sent.
const mac = (o: Mac = {}) => {
  const calls: [string, unknown][] = [];
  const api = vi.fn(async (path: string, init?: { method?: string; json?: unknown }) => {
    calls.push([`${init?.method ?? 'GET'} ${path}`, init?.json]);
    if (path === '/api/m/local/sessions/s1/move' && o.refuse && !(init?.json as { when?: string } | undefined)?.when) throw new ApiError(409, 'said by the Mac', undefined, o.refuse);
    if (path === '/api/claude/account/move' && o.failOthers) throw new Error('down');
    return view([OWN, WORK]);
  }) as unknown as Api;
  const sent: string[] = [];
  const m = createAccountMove(api, 's1', (text) => void sent.push(text));
  return { m, calls, sent };
};
const loaded = async (o: Mac = {}) => {
  const r = mac(o);
  await r.m.load('own@example.com');
  return r;
};

describe('createAccountMove', () => {
  it('has the accounts the session can go on on', async () => {
    const { m } = await loaded();
    expect(ids(m.getSnapshot().accounts!)).toEqual([WORK.id]);
  });

  it('offers to move this session alone, until told to move them all', async () => {
    const { m } = await loaded();
    m.offer('继续', false);
    expect(m.getSnapshot().scope).toBe('this');
    m.choose('all');
    expect(m.getSnapshot().scope).toBe('all');
    m.dismiss();
    m.offer('继续', false);
    expect(m.getSnapshot().scope).toBe('this');
  });

  it('moves this session alone to the account, leaving the account in use and the others, and says what was asked for once it runs there', async () => {
    const { m, calls, sent } = await loaded();
    m.offer('谢谢', true);
    await m.move(WORK.id);
    expect(calls.slice(1)).toEqual([['POST /api/m/local/sessions/s1/move', { to: WORK.id }]]);
    expect(m.getSnapshot()).toMatchObject({ asking: null, moving: null, waiting: { email: 'work@example.com', text: '谢谢' } });
    m.seen('work@example.com');
    expect(sent).toEqual(['谢谢']);
  });

  it.each(['now', 'free'] as const)('moves this session alone %s when told to, still to the account asked for', async (when) => {
    const { m, calls } = await loaded({ refuse: 'session-busy' });
    m.offer('继续', false);
    await m.move(WORK.id);
    await m.move(WORK.id, when);
    expect(calls.filter(([c]) => c === 'POST /api/m/local/sessions/s1/move').map(([, json]) => json)).toEqual([{ to: WORK.id }, { to: WORK.id, when }]);
    expect(calls.map(([c]) => c)).not.toContain('PUT /api/claude/account');
  });

  it('picks the account, moves this session to it and then the rest, and says what was asked for once this one runs there', async () => {
    const { m, calls, sent } = await loaded();
    m.offer('谢谢', true);
    m.choose('all');
    await m.move(WORK.id);
    expect(calls.slice(1)).toEqual([
      ['PUT /api/claude/account', { id: WORK.id }],
      ['POST /api/m/local/sessions/s1/move', undefined],
      ['POST /api/claude/account/move', undefined],
    ]);
    expect(m.getSnapshot()).toMatchObject({ asking: null, moving: null, waiting: { email: 'work@example.com', text: '谢谢' } });
    m.seen('own@example.com');
    expect(sent).toEqual([]);
    m.seen('work@example.com');
    m.seen('work@example.com');
    expect(sent).toEqual(['谢谢']);
    expect(m.getSnapshot().waiting).toBeNull();
  });

  it('shows why, says nothing, keeps the offer open and moves no other session when this one is not moved', async () => {
    const { m, calls, sent } = await loaded({ refuse: 'open-on-mac-busy' });
    m.offer('继续', false);
    m.choose('all');
    await m.move(WORK.id);
    expect(m.getSnapshot()).toMatchObject({ asking: { text: '继续', typed: false }, moving: null, waiting: null, error: t.serverErrors['open-on-mac-busy'] });
    expect(calls.map(([c]) => c)).not.toContain('POST /api/claude/account/move');
    m.seen('work@example.com');
    expect(sent).toEqual([]);
  });

  it.each(['session-busy', 'open-on-mac-busy'])('offers to move now or once free when refused for something at work (%s)', async (code) => {
    const { m } = await loaded({ refuse: code });
    m.offer('继续', false);
    await m.move(WORK.id);
    expect(m.getSnapshot()).toMatchObject({ blocked: WORK.id, error: t.serverErrors[code] });
  });

  it.each(['cannot-move', 'move-failed'])('offers nothing more when refused for anything else (%s)', async (code) => {
    const { m } = await loaded({ refuse: code });
    m.offer('继续', false);
    await m.move(WORK.id);
    expect(m.getSnapshot().blocked).toBeNull();
  });

  it.each(['now', 'free'] as const)('asks the Mac to move it %s when told to, and goes on as moved', async (when) => {
    const { m, calls, sent } = await loaded({ refuse: 'session-busy' });
    m.offer('继续', false);
    m.choose('all');
    await m.move(WORK.id);
    await m.move(WORK.id, when);
    expect(calls.filter(([c]) => c === 'POST /api/m/local/sessions/s1/move').map(([, json]) => json)).toEqual([undefined, { when }]);
    expect(m.getSnapshot()).toMatchObject({ asking: null, blocked: null, error: null, waiting: { email: 'work@example.com', text: '继续' } });
    m.seen('work@example.com');
    expect(sent).toEqual(['继续']);
  });

  it('says nothing once moved when asked from the menu, with nothing to say', async () => {
    const { m, calls, sent } = await loaded();
    m.offer(null);
    await m.move(WORK.id);
    expect(calls.map(([c]) => c)).toContain('POST /api/m/local/sessions/s1/move');
    m.seen('work@example.com');
    expect(sent).toEqual([]);
    expect(m.getSnapshot().waiting).toBeNull();
  });

  it('forgets a refusal once closed', async () => {
    const { m } = await loaded({ refuse: 'session-busy' });
    m.offer('继续', false);
    await m.move(WORK.id);
    m.dismiss();
    expect(m.getSnapshot()).toMatchObject({ blocked: null, error: null });
  });

  it('goes on as moved when only the move of the other sessions fails', async () => {
    const { m, sent } = await loaded({ failOthers: true });
    m.offer('继续', false);
    m.choose('all');
    await m.move(WORK.id);
    expect(m.getSnapshot()).toMatchObject({ asking: null, error: null, waiting: { email: 'work@example.com', text: '继续' } });
    m.seen('work@example.com');
    expect(sent).toEqual(['继续']);
  });

  it.each([
    ['nothing was asked for', null],
    ['the account is not one to move to', 'own'],
  ])('moves nothing when %s', async (_, to) => {
    const { m, calls } = await loaded();
    if (to) m.offer('继续', false);
    await m.move(to ? OWN.id : WORK.id);
    expect(calls).toHaveLength(1);
  });

  it('takes one move at a time', async () => {
    const { m, calls } = await loaded();
    m.offer('继续', false);
    m.choose('all');
    const first = m.move(WORK.id);
    void m.move(WORK.id);
    await first;
    expect(calls.filter(([c]) => c === 'PUT /api/claude/account')).toHaveLength(1);
  });

  it('gives back what was typed when not moved, and nothing when it was not typed', async () => {
    const { m } = await loaded();
    m.offer('谢谢', true);
    expect(m.dismiss()).toBe('谢谢');
    m.offer('继续', false);
    expect(m.dismiss()).toBeNull();
    expect(m.getSnapshot().asking).toBeNull();
  });

  it('tells its listeners of each change', async () => {
    const { m } = await loaded();
    const heard = vi.fn();
    const stop = m.subscribe(heard);
    m.offer('继续', false);
    m.dismiss();
    stop();
    m.offer('继续', false);
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
