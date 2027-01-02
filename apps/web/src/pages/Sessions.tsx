import { useEffect, useReducer, useRef, useState } from 'react';
import { api, errorText, isAgent, MACHINE, type RecentConversation, type TermSession } from '../api';
import { leaveSession } from '@workoffdesk/client/sessions/leave';
import { pinAction } from '@workoffdesk/client/sessions/pin';
import { ActionSheet, type Action } from '../components/ActionSheet';
import { MacItem } from '../components/MacItem';
import { followMacRecent, keptMacRecent, macShown, shownHere } from '@workoffdesk/client/sessions/macRecent';
import { NewSessionSheet } from '../components/NewSessionSheet';
import { RenameSheet } from '../components/RenameSheet';
import { listTime } from '@workoffdesk/client/model/format';
import { folderBeside, listView } from '@workoffdesk/client/sessions/sessionListView';
import { ACTION_PX, gestureOf, rowShift, staysOpen } from '@workoffdesk/client/sessions/rowSwipe';
import { IconBack, IconGear, IconHistory, IconPlus, IconSearch, IconClaude, IconCodex, IconTerminal } from '../icons';
import { navigate } from '../router';
import { useListReach, useSessions } from '../sessions';
import { journals, seen, sessionList, storage, visibility } from '../platform';
import { endedChoice, groupingChoice } from '../looks';
import { useEndedList, useGrouping } from '@workoffdesk/react/settings';
import { t } from '@workoffdesk/i18n';

const link = (to: string) => (e: React.MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  navigate(to);
};

// Claude and Codex conversations people had on this Mac lately and not opened here (macRecent.ts); asked
// again whenever a session here starts or stops following one.
function useMacSessions(sessions: TermSession[] | null): RecentConversation[] {
  const [recent, setRecent] = useState(() => keptMacRecent(storage));
  const followed = (sessions ?? []).flatMap((s) => s.claudeSessionId ?? s.codexThreadId ?? []).sort().join(' ');
  useEffect(() => followMacRecent({ api, storage, visibility }, setRecent), [followed]);
  return macShown(recent, Date.now(), sessions ?? []);
}

// A row slides left under the finger to show its actions, as a long press shows them on the phone. Opening one
// row closes the others; a tap on an open row closes it rather than opening the session. A past session is
// drawn as a conversation on the Mac is, with no status: nothing runs in it. The name and when it last changed
// have the first line, as in a chat list; what the session is doing is marked on its picture.
// faded: the Mac not heard from; toGo: messages sent from here it has not had, which keep the row clear.
function Row({ s, folder, open, current, unread, onOpen, actions, faded, toGo }: { s: TermSession; folder: string | null; open: boolean; current: boolean; unread: boolean; onOpen: (open: boolean) => void; actions: Action[]; faded: boolean; toGo: number }) {
  const to = `/m/${MACHINE}/s/${s.id}`;
  const status = isAgent(s.kind) && !s.past ? s.status : null;
  const drag = useRef<{ x: number; y: number; swiping: boolean; moved: boolean } | null>(null);
  const [dx, setDx] = useState<number | null>(null);
  const width = actions.length * ACTION_PX;
  const base = open ? -width : 0;
  const shift = dx ?? base;

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, swiping: false, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (!d.swiping && !d.moved) {
      const gesture = gestureOf(mx, my);
      if (!gesture) return;
      d.moved = true;
      if (gesture === 'scroll') return;
      d.swiping = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.swiping) setDx(rowShift(open, width, mx));
  };
  const onPointerUp = () => {
    if (drag.current?.swiping && dx !== null) onOpen(staysOpen(open, dx, width));
    setDx(null);
  };
  const onClick = (e: React.MouseEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved || open) {
      e.preventDefault();
      if (open && !d?.moved) onOpen(false);
      return;
    }
    link(to)(e);
  };

  return (
    <div className={`sess-row${s.pinned ? ' pinned' : ''}${dx !== null ? ' dragging' : ''}${faded && !toGo ? ' unreached' : ''}`}>
      {shift < 0 && (
        <span className="sess-actions" style={{ width }}>
          {actions.map((a) => (
            <button key={a.label} className={a.destructive ? 'sess-action danger' : a.neutral ? 'sess-action neutral' : 'sess-action'} onClick={a.run}>
              {a.label}
            </button>
          ))}
        </span>
      )}
      <a
        className={current ? 'sess-item current' : 'sess-item'}
        aria-current={current ? 'page' : undefined}
        data-testid="session-card"
        href={to}
        style={shift ? { transform: `translateX(${shift}px)` } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
          setDx(null);
        }}
        onClick={onClick}
        draggable={false}
      >
        <span className={`avatar ${s.kind}${s.past ? ' mac' : ''}`} aria-hidden>
          {s.kind === 'codex' ? <IconCodex /> : isAgent(s.kind) ? <IconClaude /> : <IconTerminal />}
          {status === 'waiting' && <span className="needs-you" />}
          {status === 'working' && <span className="busy" />}
          {unread && status !== 'working' && status !== 'waiting' && <span className="unread" />}
        </span>
        <span className="sess-main">
          <span className="sess-top">
            <span className="sess-name">{s.title}</span>
            <span className="sess-time">{listTime(s.lastActivity)}</span>
          </span>
          <span className="sess-sub">
            {status === 'working' && <span className="sr-only">{t.status.working}</span>}
            {unread && status !== 'working' && status !== 'waiting' && <span className="sr-only">{t.unread}</span>}
            {status === 'waiting' && <span className="sess-badge waiting">{t.needsYou}</span>}
            {folder && <span className="sess-dir">{folder}</span>}
            {faded && toGo ? <span className="sess-said to-go">{t.toGoOnReach(toGo)}</span> : <span className="sess-said">{s.lastReply}</span>}
          </span>
        </span>
      </a>
    </div>
  );
}

export function Sessions({ current }: { current?: string } = {}) {
  const sessions = useSessions();
  const reach = useListReach();
  // While the Mac is not heard from, what waits to go is counted again as it changes.
  const [, journalChanged] = useReducer((n: number) => n + 1, 0);
  useEffect(() => (reach.live ? undefined : journals.subscribeAny(journalChanged)), [reach.live]);
  const mac = useMacSessions(sessions);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<TermSession | null>(null);
  const [deleting, setDeleting] = useState<TermSession | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { grouping } = useGrouping(groupingChoice);
  const { endedList, toggleEnded } = useEndedList(endedChoice);
  const { sorted, shown, groups } = listView(sessions && shownHere(sessions, mac), query, grouping, endedList);
  const unread = sorted ? seen.unreadOf(sorted) : new Set<string>();
  const leave = (s: TermSession) => {
    setProblem(null);
    leaveSession(api, sessionList, s).catch((e: unknown) => setProblem(errorText(e, s.past ? t.deleteFailed : t.notEnded, s.past ? t.deleteFailed : t.endFailed)));
  };
  const actions = (s: TermSession): Action[] => {
    const then = (run: () => void) => () => {
      setOpenId(null);
      run();
    };
    const pin = pinAction(api, s);
    return [
      {
        label: pin.label,
        run: then(() => {
          setProblem(null);
          void pin.run().then(setProblem);
        }),
      },
      { label: t.renameAction, neutral: true, run: then(() => setRenaming(s)) },
      s.past ? { label: t.delete, destructive: true, run: then(() => setDeleting(s)) } : { label: t.endSession, destructive: true, run: then(() => leave(s)) },
    ];
  };
  return (
    <main className="list-page">
      <header className="list-top">
        <a className="icon-btn" href="/settings" aria-label={t.settings} onClick={link('/settings')}>
          <IconGear />
        </a>
        <h1>{t.sessions}</h1>
        <span className="list-top-right">
          <a className="icon-btn" href="/conversations" aria-label={t.conversationsOnMac} onClick={link('/conversations')}>
            <IconHistory />
          </a>
          <button className="icon-btn" aria-label={t.newSession} onClick={() => setCreating(true)}>
            <IconPlus />
          </button>
        </span>
      </header>
      {!reach.live && (
        <div className="list-unreached" role="alert">
          <strong>{t.macNotReached}</strong>
          <span>{t.macNotReachedSub(reach.heardAt === null ? null : listTime(reach.heardAt))}</span>
        </div>
      )}
      {problem && <p className="alert list-problem">{problem}</p>}
      {!sorted && <p className="muted center">{t.loading}</p>}
      {sorted?.length === 0 && (
        <div className="empty">
          <IconTerminal />
          <strong>{t.noSessions}</strong>
          <span>{t.noSessionsSub}</span>
        </div>
      )}
      {!!sorted?.length && shown.length === 0 && <p className="muted center">{t.notFound(query.trim())}</p>}
      {shown.length > 0 && (
        <div className="sess-list">
          {groups.map((g) => [
            g.fold ? (
              <h2 key={`g-${g.title}`} className="sess-group">
                <button className="sess-fold" aria-expanded={!g.fold.folded} onClick={toggleEnded}>
                  {g.title}
                  <small>{g.fold.count}</small>
                  <IconBack />
                </button>
              </h2>
            ) : (
              g.title && (
                <h2 key={`g-${g.cwd ?? g.title}`} className="sess-group">
                  {g.title}
                  <small>{g.sessions.length}</small>
                </h2>
              )
            ),
            ...g.sessions.map((s) => (
            <Row
              key={s.id}
              s={s}
              folder={folderBeside(s, g)}
              unread={unread.has(s.id)}
              open={openId === s.id}
              current={s.id === current}
              onOpen={(open) => setOpenId(open ? s.id : null)}
              actions={actions(s)}
              faded={!reach.live}
              toGo={journals.toGo(s.id)}
            />
            )),
          ])}
        </div>
      )}
      {mac.length > 0 && !query.trim() && (
        <div className="sess-list">
          <h2 className="sess-group">
            {t.otherMacSessions}
            <small>{mac.length}</small>
          </h2>
          {mac.map((r) => (
            <MacItem key={r.sessionId} r={r} current={r.sessionId === current} />
          ))}
          <p className="muted sess-hint">{t.startInTmuxHint}</p>
        </div>
      )}
      {/* At the end, held at the bottom of the screen as the phone's search is. */}
      {!!sorted?.length && (
        <label className="list-search">
          <IconSearch />
          <input type="search" aria-label={t.search} placeholder={t.search} value={query} onChange={(e) => setQuery(e.target.value)} enterKeyHint="search" />
        </label>
      )}
      {creating && <NewSessionSheet onClose={() => setCreating(false)} />}
      {renaming && <RenameSheet session={renaming} onClose={() => setRenaming(null)} onFailed={setProblem} />}
      {deleting && (
        <ActionSheet
          title={t.deleteSessionTitle}
          message={t.deleteSessionSub}
          side
          actions={[{ label: t.delete, destructive: true, run: () => leave(deleting) }]}
          onClose={() => setDeleting(null)}
        />
      )}
    </main>
  );
}
