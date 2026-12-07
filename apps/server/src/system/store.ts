import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { ownName } from './copyName.js';
import { writeJsonAtomic } from './paths.js';

export type User = { username: string; hash: string };

export type Passkey = {
  id: string;
  publicKey: string;
  counter: number;
  transports?: string[];
  name: string;
  createdAt: number;
  lastUsedAt?: number;
};

export type Login = {
  id: string;
  createdAt: number;
  lastSeen: number;
  ua: string;
  method: 'password' | 'passkey';
};

export type PushSub = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  createdAt: number;
};

// An iPhone app that asked for notifications. words: what to say for each event, in the phone's language;
// hidden, for a notification the phone could not open. relay: the App Store app's relay, and the key this
// server seals notifications with for it (notify/seal.ts).
export type ApnsDeviceRecord = {
  token: string;
  topic: string;
  words: { waiting: string; idle: string; hidden?: string };
  relay?: ApnsRelay;
  host?: 'production' | 'sandbox';
  createdAt: number;
};

export type ApnsRelay = { url: string; key: string };

export type SessionKind = 'shell' | 'claude' | 'codex';

// title: the name given the session, or its directory's; named: it was given one (here, or by /rename in
// Claude). What the agent calls its conversation: customTitle, a name given there before it came here;
// aiTitle, what Claude or Codex made of it.
export type SessionMeta = {
  title: string;
  named?: boolean;
  customTitle?: string;
  aiTitle?: string;
  // A name given here that its agent has not taken yet.
  naming?: string;
  kind: SessionKind;
  cwd: string;
  claudeSessionId?: string;
  // The Codex thread a codex session holds, once known.
  codexThreadId?: string;
  // The config dir its Claude runs with, "" for the default; unknown for one started before this was kept.
  claudeDir?: string;
  // Its Claude was started with a terminal's environment, and so runs on that terminal's account.
  terminal?: boolean;
  // To be moved once its turn is over: to movingTo when that is set, else to the account in use.
  moving?: boolean;
  movingTo?: string;
  // When it was pinned to the top of the list, in ms.
  pinned?: number;
  createdAt: number;
};

// A Claude or Codex session gone from tmux, kept with its journal until a person deletes it; lastActivity: when
// something last happened in it.
export type PastSession = SessionMeta & { lastActivity: number };

// What a session is called: the name given it, else what its agent calls the conversation, else, for a copy Claude
// Code made of a conversation, the name of the one it is a copy of (original), else its directory's name. One kept
// without named was given its name unless that is the directory's. A name Claude Code gave a copy is none of these.
export function shownTitle(meta: SessionMeta, original?: string | null): string {
  return ownTitle(meta) || original || ownName(meta.title) || basename(meta.cwd) || meta.cwd;
}

// The name given a session, or the one its agent gave the conversation; none when it has neither.
export function ownTitle(meta: SessionMeta): string | undefined {
  const named = meta.named ?? meta.title !== (basename(meta.cwd) || meta.cwd);
  return (named && ownName(meta.title)) || ownName(meta.customTitle) || ownName(meta.aiTitle);
}

// One of a plan's limits: the share used, and when it resets.
export type Limit = { used: number; resetsAt?: number };

// What a Claude account had used when one of its sessions last said; at: when, in ms.
export type AccountLimits = { fiveHour?: Limit; sevenDay?: Limit; at: number };

// A conversation open in a terminal on the Mac, to be taken over once the step there is done, until then.
export type WaitedTakeOver = { kind: 'claude' | 'codex'; cwd: string; title?: string; until: number };

export type State = {
  user?: User;
  passkeys: Passkey[];
  logins: Login[];
  pushSubs: PushSub[];
  apnsDevices: ApnsDeviceRecord[];
  sessions: Record<string, SessionMeta>;
  past: Record<string, PastSession>;
  // The names given here to sessions, by the Claude conversation each held, kept after the session ends.
  claudeNames: Record<string, string>;
  // The take-overs waited on, by the conversation each is of.
  takeOvers?: Record<string, WaitedTakeOver>;
  // The Claude account picked for sessions started here (its config dir, "" the default); unset until one is.
  claudeAccount?: string;
  // What each Claude account had used when its sessions last said, by config dir.
  claudeLimits?: Record<string, AccountLimits>;
  vapid?: { publicKey: string; privateKey: string };
};

export function emptyState(): State {
  return { passkeys: [], logins: [], pushSubs: [], apnsDevices: [], sessions: {}, past: {}, claudeNames: {} };
}

export class Store {
  private state: State = emptyState();
  private version = '';

  constructor(readonly file: string) {
    this.reload();
  }

  get(): State {
    this.reload();
    return this.state;
  }

  update(fn: (s: State) => void): void {
    const next = structuredClone(this.get());
    fn(next);
    writeJsonAtomic(this.file, next);
    this.state = next;
  }

  // Atomic writes replace the inode, so any write by another process changes the version.
  private reload(): void {
    const version = fileVersion(this.file);
    if (!version || version === this.version) return;
    this.state = { ...emptyState(), ...JSON.parse(readFileSync(this.file, 'utf8')) };
    this.version = version;
  }
}

function fileVersion(file: string): string {
  const st = statSync(file, { throwIfNoEntry: false });
  return st ? `${st.ino}:${st.mtimeMs}:${st.size}` : '';
}
