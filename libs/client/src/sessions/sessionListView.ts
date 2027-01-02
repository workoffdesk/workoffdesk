import { t } from '@workoffdesk/i18n';
import type { TermSession } from '../base/api';
import type { EndedChoice, GroupingChoice } from '../settings/choices';
import { dirName, shortPath } from '../model/format';

// Whether a session fits what was typed in the search: its title or folder holds it, in any case.
export const matches = (s: TermSession, query: string) => {
  const needle = query.trim().toLowerCase();
  return !needle || [s.title, s.cwd, shortPath(s.cwd)].some((f) => f.toLowerCase().includes(needle));
};

// cwd: the folder the group is of, a git repository's main folder or a folder outside git; null for a group
// whose heading names no folder (the ended ones, or all of them when the list is not grouped). fold: for a group
// its heading opens and folds, whether it is folded (its sessions then left out) and how many it holds. needs:
// the sessions waiting for you.
export type SessionGroup = { cwd: string | null; title: string | null; sessions: TermSession[]; fold?: { folded: boolean; count: number }; needs?: true };
export type ListView = { sorted: TermSession[] | null; shown: TermSession[]; groups: SessionGroup[] };

// Nothing runs in it: its agent quit, in the terminal left behind or gone from tmux with it (a past one).
const ended = (s: TermSession) => s.status === 'ended';
// The project a session is in: its git repository, worktrees and all, or its folder outside git (or from a Mac
// that does not say).
const projectOf = (s: TermSession) => s.project ?? s.cwd;

// The session list as both apps show it: the newest first, those that fit the search; those waiting for you first,
// pinned or not, under a heading of their own; then the pinned ones, the
// one pinned last on top, with no heading (their rows have a colour of their own); those running by project, the
// one worked in last first, or as one when not grouped; then those that have ended in one group of their own, folded
// to its heading as chosen (endedList), but for a search, which shows what fits. The running go without a heading when
// they are one project, or all of them when not grouped. sorted is null while the list is loading.
export function listView(sessions: TermSession[] | null, query: string, grouping: GroupingChoice, endedList: EndedChoice): ListView {
  const sorted = sessions && [...sessions].sort((a, b) => b.lastActivity - a.lastActivity);
  const shown = sorted?.filter((s) => matches(s, query)) ?? [];
  const waiting = shown.filter((s) => s.status === 'waiting');
  const others = shown.filter((s) => s.status !== 'waiting');
  const pinned = others.filter((s) => s.pinned).sort((a, b) => b.pinned! - a.pinned!);
  const rest = others.filter((s) => !s.pinned);
  const running = rest.filter((s) => !ended(s));
  const groups: SessionGroup[] = waiting.length ? [{ cwd: null, title: t.needsYouGroup, sessions: waiting, needs: true }] : [];
  if (pinned.length) groups.push({ cwd: null, title: null, sessions: pinned });
  if (grouping === 'none') {
    if (running.length) groups.push({ cwd: null, title: null, sessions: running });
  } else {
    const projects: SessionGroup[] = [];
    for (const s of running) {
      const key = projectOf(s);
      const g = projects.find((x) => x.cwd === key);
      if (g) g.sessions.push(s);
      else projects.push({ cwd: key, title: dirName(key), sessions: [s] });
    }
    if (projects.length === 1) projects[0].title = null;
    groups.push(...projects);
  }
  const over = rest.filter(ended);
  if (over.length && query.trim()) groups.push({ cwd: null, title: t.endedSessions, sessions: over });
  else if (over.length) {
    const folded = endedList === 'folded';
    groups.push({ cwd: null, title: t.endedSessions, sessions: folded ? [] : over, fold: { folded, count: over.length } });
  }
  return { sorted, shown, groups };
}

// Where a row is, beside its title, said once: under its project's heading, the folder of it it is in (a
// worktree's or a folder's name) unless that is the project's own; with no heading, or under Ended, its project.
// Nothing when the title already is that name.
export function folderBeside(s: TermSession, group: SessionGroup): string | null {
  const headed = group.cwd !== null && group.title !== null;
  if (headed && s.cwd === group.cwd) return null;
  const place = dirName(headed ? s.cwd : projectOf(s));
  return place === s.title ? null : place;
}
