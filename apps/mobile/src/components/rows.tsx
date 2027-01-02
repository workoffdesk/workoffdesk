import { agentOf, isAgent, type RecentConversation, type TermSession } from '@workoffdesk/client/base/api';
import { dirName, listTime } from '@workoffdesk/client/model/format';
import { t } from '@workoffdesk/i18n';
import { router, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ActionSheetIOS, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { routerStack } from '../listStack';
import { openSessionOverList } from '../openSession';
import { tint, type Colors, type Theme } from '../theme';
import { SwipeRow } from './SwipeRow';

// neutral: grey beside the main action.
export type RowAction = { label: string; run: () => void; destructive?: boolean; neutral?: boolean };

// A session here. It slides left to show its actions, as on the web, and a long press opens them in a sheet;
// VoiceOver has them as its actions. open: whether it is the one row the list has open; a tap on an open row
// shuts it rather than opening the session. A past one is drawn as a conversation on the Mac is, with no status:
// nothing runs in it. current: the one open beside the list, drawn as held. The name and when it last changed
// have the first line, as in a chat list; what the session is doing, where it is and what it said, the second.
type OpenRow = { open: boolean; setOpen: Dispatch<SetStateAction<string | null>>; holdScroll: () => () => void };
// faded: what it shows may not be so any more, the Mac not heard from; toGo: messages sent from here the Mac has not had,
// which keep the row clear, as they will go.
export function Row({ s, folder, unread, current, theme, actions, open, setOpen, holdScroll, faded = false, toGo = 0 }: { s: TermSession; folder: string | null; unread: boolean; current: boolean; theme: Theme; actions: RowAction[]; faded?: boolean; toGo?: number } & OpenRow) {
  const st = useMemo(() => rowStyles(theme), [theme]);
  const { c } = theme;
  const here = usePathname();
  const row = s.pinned ? c.rowPinned : c.row;
  const status = isAgent(s.kind) && !s.past ? s.status : null;
  const hold = () => {
    const destructive = actions.findIndex((a) => a.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      { title: s.title, options: [...actions.map((a) => a.label), t.cancel], cancelButtonIndex: actions.length, destructiveButtonIndex: destructive < 0 ? undefined : destructive },
      (i) => actions[i]?.run(),
    );
  };
  return (
    <SwipeRow id={s.id} open={open} setOpen={setOpen} holdScroll={holdScroll} actions={actions} theme={theme}>
      <Pressable
        testID="session-card"
        accessibilityRole="button"
        accessibilityState={{ selected: current }}
        accessibilityValue={status === 'working' ? { text: t.status.working } : unread && status !== 'waiting' ? { text: t.unread } : undefined}
        onPress={() => (open ? setOpen(null) : openSessionOverList(routerStack(() => here), s.id))}
        onLongPress={hold}
        accessibilityActions={actions.map((a, i) => ({ name: String(i), label: a.label }))}
        onAccessibilityAction={(e) => actions[Number(e.nativeEvent.actionName)]?.run()}
        style={({ pressed }) => [st.item, { backgroundColor: pressed || current ? c.rowHeld : row }]}
      >
        {/* What it shows fades, not the row: the swipe actions behind it stay hidden. */}
        <View style={[st.face, faded && !toGo && { opacity: 0.6 }]}>
        <Avatar kind={s.kind} faded={!!s.past} c={c} />
        <View style={st.main}>
          <View style={st.top}>
            <Text style={st.name} numberOfLines={1}>
              {s.title}
            </Text>
            <Text style={st.time}>{listTime(s.lastActivity)}</Text>
          </View>
          <Sub state={status === 'waiting' ? 'waiting' : status === 'working' ? 'working' : null} folder={folder} said={s.lastReply} toGo={faded ? toGo : 0} unread={unread && status !== 'waiting' && status !== 'working'} theme={theme} />
        </View>
        </View>
      </Pressable>
    </SwipeRow>
  );
}

// A row's second line: what the agent is doing, as a dot and a word in the state's colour, where the session is,
// and what it said last; a pink dot at the end when that is not yet looked at.
function Sub({ state, folder, said, toGo = 0, unread, danger, theme }: { state: 'waiting' | 'working' | null; folder: string | null; said?: string | null; toGo?: number; unread?: boolean; danger?: string; theme: Theme }) {
  const st = useMemo(() => rowStyles(theme), [theme]);
  const { c } = theme;
  const color = state === 'waiting' ? c.waiting : state === 'working' ? c.working : null;
  return (
    <View style={st.sub}>
      {color && (
        <>
          <View style={[st.dot, { backgroundColor: color }]} />
          <Text style={[st.state, { color }]}>{state === 'waiting' ? t.needsYou : t.status.working}</Text>
        </>
      )}
      {!!danger && <Text style={[st.state, { color: c.danger }]}>{(color ? '· ' : '') + danger}</Text>}
      {!!folder && (
        <Text style={st.dir} numberOfLines={1}>
          {(color || danger ? '· ' : '') + folder}
        </Text>
      )}
      {toGo ? (
        <Text style={[st.said, { color: c.waiting }]} numberOfLines={1}>
          {(color || danger || folder ? '· ' : '') + t.toGoOnReach(toGo)}
        </Text>
      ) : said ? (
        <Text style={st.said} numberOfLines={1}>
          {(color || danger || folder ? '· ' : '') + said}
        </Text>
      ) : (
        <View style={st.said} />
      )}
      {unread && <View style={[st.unread, { backgroundColor: c.needsYou }]} />}
    </View>
  );
}

function Avatar({ kind, faded, c }: { kind: TermSession['kind']; faded: boolean; c: Colors }) {
  const st = rowStyles.avatar;
  return (
    <View style={[st, faded && { opacity: 0.55 }, { backgroundColor: kind === 'codex' ? c.codex : isAgent(kind) ? c.claude : c.shell }]}>
      {isAgent(kind) ? <AgentMark codex={kind === 'codex'} c={c} /> : <SymbolView name="terminal" tintColor="#fff" size={20} />}
    </View>
  );
}

const MARKS = { claude: require('../../assets/agents/claude.png'), codex: require('../../assets/agents/codex.png') };
const MARK = 22;

// Claude's mark or Codex's, drawn in the colour its avatar takes (scripts/agent-marks.sh draws them).
function AgentMark({ codex, c }: { codex: boolean; c: Colors }) {
  return <Image source={codex ? MARKS.codex : MARKS.claude} style={{ width: MARK, height: MARK, tintColor: codex ? c.codexMark : '#fff' }} />;
}

// A Claude or Codex conversation on the Mac, opened to read before picking it up here. One still open in a
// terminal there is drawn as a session here is, with what the agent does in it.
export function MacRow({ r, current = false, theme }: { r: RecentConversation; current?: boolean; theme: Theme }) {
  const st = useMemo(() => rowStyles(theme), [theme]);
  const { c } = theme;
  const status = r.onMac?.status;
  const terminals = r.onMac?.terminals ?? 0;
  const codex = agentOf(r) === 'codex';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: current }}
      accessibilityValue={status === 'busy' ? { text: t.status.working } : undefined}
      onPress={() => router.push({ pathname: codex ? '/codex/[sid]' : '/claude/[sid]', params: { sid: r.sessionId } })}
      style={({ pressed }) => [st.item, { backgroundColor: pressed || current ? c.rowHeld : c.row }]}
    >
      <Avatar kind={codex ? 'codex' : 'claude'} faded={!status} c={c} />
      <View style={st.main}>
        <View style={st.top}>
          <Text style={st.name} numberOfLines={1}>
            {r.title}
          </Text>
          <Text style={st.time}>{listTime(r.lastActivity)}</Text>
        </View>
        <Sub
          state={status === 'waiting' ? 'waiting' : status === 'busy' ? 'working' : null}
          danger={terminals > 1 ? t.openInTerminals(terminals) : undefined}
          folder={r.cwd ? dirName(r.cwd) : null}
          said={r.lastPrompt}
          theme={theme}
        />
      </View>
    </Pressable>
  );
}

// A group of rows on one card, a hairline between them; the sessions waiting for you on one edged in amber.
export function GroupCard({ needs = false, theme, children }: { needs?: boolean; theme: Theme; children: ReactNode[] }) {
  const st = useMemo(() => rowStyles(theme), [theme]);
  const { c, dark } = theme;
  return (
    <View style={[st.cardShadow, needs ? { shadowColor: c.waiting, shadowOpacity: dark ? 0.22 : 0.18, shadowRadius: 12 } : !dark && st.cardLift]}>
      <View style={[st.card, needs && { borderColor: tint(c.waiting, dark ? 35 : 50) }]}>
        {children.map((child, i) => (
          <View key={i}>
            {i > 0 && <View style={st.rule} />}
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

// A group's heading, with how many it holds: the sessions waiting for you in amber, their count on a pill.
export function GroupLabel({ title, count, needs = false, theme }: { title: string; count: number; needs?: boolean; theme: Theme }) {
  const st = useMemo(() => rowStyles(theme), [theme]);
  const { c } = theme;
  return (
    <View style={st.group}>
      <Text style={[st.groupTitle, needs && { color: c.waiting }]}>{title}</Text>
      {needs ? (
        <Text style={[st.groupPill, { color: c.waiting, backgroundColor: tint(c.waiting, 16) }]}>{count}</Text>
      ) : (
        <Text style={st.groupCount}>{count}</Text>
      )}
    </View>
  );
}

const avatarStyle = { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' } as const;

export const rowStyles = Object.assign(
  ({ c, fs }: Theme) =>
    StyleSheet.create({
      item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 14 },
      face: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
      main: { flex: 1, minWidth: 0, gap: 4 },
      top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
      sub: { flexDirection: 'row', alignItems: 'center', gap: 6 },
      dot: { width: 7, height: 7, borderRadius: 3.5 },
      state: { fontSize: fs(13), fontWeight: '500' },
      unread: { width: 8, height: 8, borderRadius: 4, marginLeft: 2 },
      name: { flex: 1, minWidth: 0, fontSize: fs(16), fontWeight: '600', color: c.text },
      dir: { flexShrink: 1, minWidth: 0, maxWidth: '40%', fontSize: fs(13), color: c.muted },
      said: { flex: 1, minWidth: 0, fontSize: fs(13), color: c.muted },
      time: { fontSize: fs(12), color: c.muted },
      cardShadow: { marginHorizontal: 16, borderRadius: 16, backgroundColor: c.surface, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0 },
      cardLift: { shadowColor: '#1b1533', shadowOpacity: 0.06, shadowRadius: 8 },
      card: { borderRadius: 16, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
      rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 66 },
      group: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 20, paddingBottom: 8, paddingHorizontal: 20 },
      groupTitle: { fontSize: fs(13), fontWeight: '600', color: c.muted },
      groupCount: { fontSize: fs(13), color: c.muted },
      groupPill: { fontSize: fs(11), fontWeight: '700', paddingVertical: 1, paddingHorizontal: 6, borderRadius: 8, overflow: 'hidden' },
    }),
  { avatar: avatarStyle },
);
