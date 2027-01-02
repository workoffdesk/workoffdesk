import { open } from 'node:fs/promises';
import { turnInTranscript } from './transcript/turn.js';
import { execWithin, TookTooLong } from '../../system/within.js';

// The interactive Claude sessions open on this Mac outside WorkOffDesk, as Claude Code itself lists them
// (`claude agents --json`, once for every config dir a running Claude uses): each one's process, the conversation it writes and whether it is at work. busy: a turn or a shell it started
// is running; waiting: it asks the person something (a permission prompt).
export type MacClaude = { pid: number; sessionId: string; cwd: string; status: 'idle' | 'busy' | 'waiting'; tty: string | null };

// A conversation can be open in more than one terminal at once, each writing it: it is idle only when all are.
// background: busy as Claude Code says, with its turn over, so only commands it left running go on.
export type MacOpen = { claudes: MacClaude[]; status: MacClaude['status'] | 'background' };

const busiest = (claudes: MacClaude[]): MacClaude['status'] =>
  claudes.some((c) => c.status === 'waiting') ? 'waiting' : claudes.some((c) => c.status === 'busy') ? 'busy' : 'idle';

// What a conversation open in these terminals is doing, its transcript read only when Claude Code calls it busy.
export async function openStatus(claudes: MacClaude[], transcript: () => Promise<string | null> | null): Promise<MacOpen['status']> {
  const status = busiest(claudes);
  if (status !== 'busy') return status;
  const path = await transcript();
  return path && turnInTranscript(path)?.over ? 'background' : status;
}

const LIST_MS = 5_000;
// How long a Claude told to stop is given to write the rest of its transcript and go: it took under a second.
const STOP_MS = 10_000;
const STOP_LOOK_MS = 100;

const STATUSES = new Set(['idle', 'busy', 'waiting']);

// Claude Code, or ps, did not answer in time: what is open on the Mac cannot be told, which is not that none is.
export class MacUnanswered extends Error {
  constructor() {
    super('the Mac did not say in time which Claude conversations are open in its terminals');
  }
}

const run = (bin: string, args: string[], env?: NodeJS.ProcessEnv) =>
  new Promise<string>((resolve, reject) =>
    execWithin(bin, args, { ms: LIST_MS, env }).then(
      ({ err, stdout }) => (err ? reject(err) : resolve(stdout)),
      (e) => reject(e instanceof TookTooLong ? new MacUnanswered() : e),
    ),
  );

// What a program that answered, but not with a listing, is taken for; one that did not answer stays unanswered.
const orElse =
  <T>(value: (e: unknown) => T) =>
  (e: unknown): T => {
    if (e instanceof MacUnanswered) throw e;
    return value(e);
  };
const outOf = (e: unknown) => String((e as { stdout?: unknown }).stdout ?? '');

// Every interactive Claude listed, WorkOffDesk's own included (here), with the name it goes by.
type Listed = MacClaude & { name: string | null; here: boolean };

// The listing running. Those asked for in the turn it started share it; one asked for later waits for the next,
// which sees a Claude opened meanwhile.
const running = new Map<string, { listing: Promise<Listed[]>; joinable: boolean }>();
const made = new Map<string, { at: number; claudes: Listed[] }>();

// None when Claude Code cannot say (too old for `agents`, not installed): then nothing is known to be open.
// MacUnanswered when it does not answer in time. recentMs: for what is only shown, one made up to that long ago
// will do, and is answered at once while a new one is made (listing starts Claude Code, which can take seconds);
// one not answered then is the last that was.
export function listMacClaudes(claudeBin: string, recentMs = 0): Promise<MacClaude[]> {
  return listed(claudeBin, recentMs).then((all) => all.flatMap(({ name: _, here, ...c }) => (here ? [] : [c])));
}

// The conversation and name of a Claude running on this Mac, WorkOffDesk's own included, by its process.
export async function findMacClaude(claudeBin: string, pid: number): Promise<{ sessionId: string; name: string | null } | null> {
  const c = (await listed(claudeBin, 0)).find((a) => a.pid === pid);
  return c ? { sessionId: c.sessionId, name: c.name } : null;
}

function listed(claudeBin: string, recentMs: number): Promise<Listed[]> {
  const last = made.get(claudeBin);
  if (!recentMs) return listedNow(claudeBin);
  const listing = running.get(claudeBin)?.listing ?? listAgain(claudeBin);
  if (last && Date.now() - last.at < recentMs) return Promise.resolve(last.claudes);
  return listing.catch(() => made.get(claudeBin)?.claudes ?? []);
}

function listedNow(claudeBin: string): Promise<Listed[]> {
  const now = running.get(claudeBin);
  if (!now) return listAgain(claudeBin);
  if (now.joinable) return now.listing;
  return now.listing.then(
    () => listedNow(claudeBin),
    () => listedNow(claudeBin),
  );
}

function listAgain(claudeBin: string): Promise<Listed[]> {
  const at = Date.now();
  const next = listNow(claudeBin)
    .catch(orElse(() => []))
    .then((claudes) => {
      made.set(claudeBin, { at, claudes });
      return claudes;
    })
    .finally(() => running.delete(claudeBin));
  const entry = { listing: next, joinable: true };
  running.set(claudeBin, entry);
  setImmediate(() => (entry.joinable = false));
  // Those answered from the last listing do not wait on this one.
  next.catch(() => {});
  return next;
}

async function listNow(claudeBin: string): Promise<Listed[]> {
  const listings = await Promise.all(
    [...(await configDirs())].map((dir) =>
      run(claudeBin, ['agents', '--json'], dir === undefined ? undefined : { ...process.env, CLAUDE_CONFIG_DIR: dir })
        .then((out): unknown => JSON.parse(out))
        .catch(orElse((): unknown => [])),
    ),
  );
  const listed = listings.flatMap((l) => (Array.isArray(l) ? l : []));
  const found = listed.flatMap((a) =>
    a && a.kind === 'interactive' && Number.isSafeInteger(a.pid) && typeof a.sessionId === 'string' && typeof a.cwd === 'string'
      ? [
          {
            pid: a.pid as number,
            sessionId: a.sessionId as string,
            cwd: a.cwd as string,
            status: STATUSES.has(a.status) ? a.status : 'busy',
            name: typeof a.name === 'string' && a.name ? a.name : null,
          },
        ]
      : [],
  );
  // One dir can be named two ways (this server's own, and set by a terminal to the same path).
  const interactive = [...new Map(found.map((a) => [a.pid, a])).values()];
  if (!interactive.length) return [];
  const procs = await processes(interactive.map((a) => a.pid));
  return interactive.flatMap((a) => {
    const p = procs.get(a.pid);
    return p ? [{ ...a, tty: p.tty, here: p.inWorkOffDesk }] : [];
  });
}

// Where Claude Code keeps who is running: each Claude lists itself in its own config dir, and a terminal can
// set CLAUDE_CONFIG_DIR while sharing the conversations with the rest. undefined: this server's own.
async function configDirs(): Promise<Set<string | undefined>> {
  const dirs = new Set<string | undefined>([undefined]);
  const out = await run('/bin/ps', ['-E', '-ww', '-A', '-o', 'command=']).catch(orElse(outOf));
  for (const line of out.split('\n')) {
    // Claude Code's own program, or the one npm installs, which node runs.
    if (!/^(\S*\/)?(node\s+(\S*\/)?)?claude(\s|$)/.test(line)) continue;
    const dir = /(?:^|\s)CLAUDE_CONFIG_DIR=(\S+)/.exec(line)?.[1];
    if (dir) dirs.add(dir);
  }
  return dirs;
}

// Each process's terminal, and whether it runs in a WorkOffDesk session: every session's program is started
// with WORKOFFDESK_SESSION, whichever WorkOffDesk on this Mac started it, and what it starts inherits it.
// One gone since it was listed is left out.
async function processes(pids: number[]): Promise<Map<number, { tty: string | null; inWorkOffDesk: boolean }>> {
  const out = await run('/bin/ps', ['-E', '-ww', '-o', 'pid=,tty=,command=', '-p', pids.join(',')]).catch(orElse(outOf));
  const procs = new Map<number, { tty: string | null; inWorkOffDesk: boolean }>();
  for (const line of out.split('\n')) {
    const [, pid, tty, command] = /^\s*(\d+)\s+(\S+)\s(.*)$/.exec(line) ?? [];
    if (!pid) continue;
    procs.set(Number(pid), { tty: /^ttys?\d+$/.test(tty) ? tty : null, inWorkOffDesk: /(^|\s)WORKOFFDESK_SESSION=\S/.test(command) });
  }
  return procs;
}

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
};

// Tells an agent in a terminal (Claude, Codex) to quit as its own Ctrl-C would, and waits for it to be gone:
// what it writes is whole then. What it was writing in a turn is lost; what the person sent stays. note: said
// in the terminal it leaves, under the agent's own resume line, which would open the conversation a second time.
// False when it would not go in time; it is not killed harder, and must not be resumed while it runs.
export async function stopMacProcess(c: { pid: number; tty: string | null }, note: string): Promise<boolean> {
  try {
    process.kill(c.pid, 'SIGTERM');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ESRCH') throw e;
  }
  const until = Date.now() + STOP_MS;
  while (alive(c.pid)) {
    if (Date.now() > until) return false;
    await new Promise((r) => setTimeout(r, STOP_LOOK_MS));
  }
  if (c.tty) await say(`/dev/${c.tty}`, note);
  return true;
}

// The terminal may be closed with it (a tab that ran claude alone); then there is no one to tell.
async function say(tty: string, note: string): Promise<void> {
  try {
    const fh = await open(tty, 'w');
    await fh.write(`\r\n${note.replace(/\n/g, '\r\n')}\r\n`).finally(() => fh.close());
  } catch {
    // gone with it
  }
}
