import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { askToGoOn } from '../sessions/control.js';
import { idOfTmuxName, tmuxName } from '../sessions/sessionName.js';
import { m } from '../system/messages.js';
import { homeDir, socketPath, tmuxSocketFor } from '../system/paths.js';
import { shownTitle, Store, type SessionMeta, type State } from '../system/store.js';
import { Tmux } from '../system/tmux.js';
import { ask, fail } from './common.js';

export type AttachChoice = { id: string; meta: SessionMeta | undefined; ended: boolean };

// The running sessions as tmux has them, then the ended ones with a conversation to go on with, the latest first.
export function attachChoices(live: string[], st: Pick<State, 'sessions' | 'past'>): AttachChoice[] {
  const ended = Object.entries(st.past)
    .filter(([id, p]) => !live.includes(id) && (p.claudeSessionId || p.codexThreadId))
    .sort(([, a], [, b]) => b.lastActivity - a.lastActivity)
    .map(([id, p]): AttachChoice => ({ id, meta: p, ended: true }));
  return [...live.map((id): AttachChoice => ({ id, meta: st.sessions[id], ended: false })), ...ended];
}

// Two columns a character takes in a terminal: CJK, Hangul and fullwidth forms.
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1f64f}\u{1f900}-\u{1f9ff}\u{20000}-\u{3fffd}]/u;

// The line cut to `cols` columns, with … where it was cut.
function fit(line: string, cols: number | undefined): string {
  if (!cols) return line;
  let used = 0;
  let out = '';
  for (const c of line) {
    const w = WIDE.test(c) ? 2 : 1;
    if (used + w > cols) {
      while (used + 1 > cols) {
        const last = [...out].at(-1) ?? '';
        out = out.slice(0, out.length - last.length);
        used -= WIDE.test(last) ? 2 : 1;
      }
      return `${out}…`;
    }
    out += c;
    used += w;
  }
  return line;
}

// What is printed to pick from, above the question: each choice on one line of the window, its number the one to
// type; the running sessions all, then as many of the ended ones, the latest first, as the window holds, with how
// many more there are. A window that cannot be measured (output piped) or `all` lists every one.
export function pickerLines(choices: AttachChoice[], size: { rows?: number; cols?: number }, home: string, all = false): string[] {
  const where = (cwd = '') => (cwd === home || cwd.startsWith(`${home}/`) ? `~${cwd.slice(home.length)}` : cwd);
  const line = (c: AttachChoice, i: number) => fit(`${i + 1}) ${c.id}  ${c.meta ? shownTitle(c.meta) : ''}  ${where(c.meta?.cwd)}`, size.cols);
  const live = choices.filter((c) => !c.ended);
  const ended = choices.filter((c) => c.ended);
  // The question takes the last row, the heading one more, and the word of more one more if it is needed.
  const room = all || !size.rows ? ended.length : Math.max(0, size.rows - 1 - live.length - 1);
  const shown = room >= ended.length ? ended : ended.slice(0, Math.max(0, room - 1));
  const more = ended.length - shown.length;
  return [
    ...live.map(line),
    ...(shown.length ? [fit(m.cli.endedHeading, size.cols), ...shown.map((c, i) => line(c, live.length + i))] : []),
    ...(more ? [fit(m.cli.moreEnded(more), size.cols)] : []),
  ];
}

// An ended session is gone on with by the server, as the phone does it, so one conversation has one Claude.
export async function attach(args: string[]) {
  const home = homeDir();
  const tmux = new Tmux({ socket: tmuxSocketFor(home), conf: join(home, 'tmux.conf') });
  const live = (await tmux.listSessions()).flatMap((s) => idOfTmuxName(s.name) ?? []);
  const choices = attachChoices(live, new Store(join(home, 'state.json')).get());
  const all = args[0] === '--all';
  const asked = all ? undefined : args[0];
  let choice: AttachChoice | undefined = asked ? (choices.find((c) => c.id === asked) ?? { id: asked, meta: undefined, ended: false }) : undefined;
  if (!choice) {
    if (!choices.length) fail(m.cli.noSessions);
    const size = process.stdout.isTTY ? { rows: process.stdout.rows, cols: process.stdout.columns } : {};
    for (const l of pickerLines(choices, size, homedir(), all)) console.log(l);
    choice = choices[Number(await ask(m.cli.whichOne)) - 1] ?? fail(m.cli.noSuchNumber);
  }
  let id = choice.id;
  if (choice.ended) {
    try {
      id = await askToGoOn(socketPath(home, 'control.sock'), id);
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      fail(code === 'ENOENT' || code === 'ECONNREFUSED' ? m.cli.notRunning : m.cli.couldNotGoOn((e as Error).message));
    }
  }
  const r = spawnSync(tmux.bin, tmux.attachArgs(tmuxName(id)), { stdio: 'inherit', env: tmux.env() });
  process.exit(r.status ?? 0);
}
