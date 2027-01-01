import { agentOf, isAgent, type RecentConversation, type TermSession } from '@workoffdesk/client/base/api';
import { dirName, listTime } from '@workoffdesk/client/model/format';
import { t } from '@workoffdesk/i18n';
import { router, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, type Dispatch, type SetStateAction } from 'react';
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
// have the first line, as in a chat list; what the session is doing is marked on its picture.
type OpenRow = { open: boolean; setOpen: Dispatch<SetStateAction<string | null>>; holdScroll: () => () => void };
export function Row({ s, folder, unread, current, theme, actions, open, setOpen, holdScroll }: { s: TermSession; folder: string | null; unread: boolean; current: boolean; theme: Theme; actions: RowAction[] } & OpenRow) {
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
        <View style={[st.avatar, s.past && st.macAvatar, { backgroundColor: s.kind === 'codex' ? c.codex : isAgent(s.kind) ? c.claude : c.shell }]}>
          {isAgent(s.kind) ? <AgentMark codex={s.kind === 'codex'} c={c} /> : <SymbolView name="terminal" tintColor="#fff" size={26} />}
          {status === 'waiting' && <View style={[st.corner, { borderColor: row, backgroundColor: c.needsYou }]} />}
          {status === 'working' && <View style={[st.busy, { borderColor: row, backgroundColor: c.accent }]} />}
          {unread && status !== 'working' && status !== 'waiting' && <View style={[st.corner, { borderColor: row, backgroundColor: c.needsYou }]} />}
        </View>
        <View style={st.main}>
          <View style={st.top}>
            <Text style={st.name} numberOfLines={1}>
              {s.title}
            </Text>
            <Text style={st.time}>{listTime(s.lastActivity)}</Text>
          </View>
          <View style={st.sub}>
            {status === 'waiting' && <Text style={[st.badge, { color: c.waiting, backgroundColor: tint(c.waiting, 16) }]}>{t.needsYou}</Text>}
            {!!folder && (
              <Text style={st.dir} numberOfLines={1}>
                {folder}
              </Text>
            )}
            <Text style={st.said} numberOfLines={1}>
              {s.lastReply}
            </Text>
          </View>
        </View>
      </Pressable>
    </SwipeRow>
  );
}

const MARKS = { claude: require('../../assets/agents/claude.png'), codex: require('../../assets/agents/codex.png') };
const MARK = 28;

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
      style={({ pressed }) => [st.item, (pressed || current) && { backgroundColor: c.rowHeld }]}
    >
      <View style={[st.avatar, !status && st.macAvatar, { backgroundColor: codex ? c.codex : c.claude }]}>
        <AgentMark codex={codex} c={c} />
        {status === 'waiting' && <View style={[st.corner, { borderColor: c.row, backgroundColor: c.needsYou }]} />}
        {status === 'busy' && <View style={[st.busy, { borderColor: c.row, backgroundColor: c.accent }]} />}
      </View>
      <View style={st.main}>
        <View style={st.top}>
          <Text style={st.name} numberOfLines={1}>
            {r.title}
          </Text>
          <Text style={st.time}>{listTime(r.lastActivity)}</Text>
        </View>
        <View style={st.sub}>
          {status === 'waiting' && <Text style={[st.badge, { color: c.waiting, backgroundColor: tint(c.waiting, 16) }]}>{t.needsYou}</Text>}
          {terminals > 1 && <Text style={[st.badge, { color: c.danger, backgroundColor: tint(c.danger, 16) }]}>{t.openInTerminals(terminals)}</Text>}
          {!!r.cwd && (
            <Text style={st.dir} numberOfLines={1}>
              {dirName(r.cwd)}
            </Text>
          )}
          <Text style={st.said} numberOfLines={1}>
            {r.lastPrompt}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export const rowStyles = ({ c, fs }: Theme) =>
  StyleSheet.create({
    item: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 72, paddingHorizontal: 16, backgroundColor: c.row },
    avatar: { width: 48, height: 48, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
    macAvatar: { opacity: 0.55 },
    // Needs you, or said something not yet looked at: something to look at, either way.
    corner: { position: 'absolute', top: -4, right: -4, width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
    busy: { position: 'absolute', right: -4, bottom: -4, width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
    main: { flex: 1, minWidth: 0, gap: 3 },
    top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
    sub: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    badge: { fontSize: fs(11), fontWeight: '600', paddingVertical: 1, paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
    name: { flex: 1, minWidth: 0, fontSize: fs(17), color: c.text },
    dir: { flexShrink: 1, minWidth: 0, maxWidth: '40%', fontSize: fs(13), color: c.muted },
    said: { flex: 1, minWidth: 0, fontSize: fs(14), color: c.muted },
    time: { fontSize: fs(12), color: c.muted },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 76 },
    group: { fontSize: fs(15), fontWeight: '600', color: c.text, paddingTop: 18, paddingBottom: 6, paddingHorizontal: 16, backgroundColor: c.bg },
    groupCount: { fontWeight: '400', color: c.muted },
  });
