import { t } from '@workoffdesk/i18n';
import { router, usePathname } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listWidth } from '../hooks';
import type { Split } from '../split';
import { useTheme, type Theme } from '../theme';
import { GearButton, SessionList } from './SessionList';

// What is open beside the list: a session here, or a conversation on the Mac.
const openOf = (path: string) => path.match(/^\/(?:session|claude|codex)\/([^/]+)$/)?.[1] ?? null;

// The session list on the left of a wide screen, with the bar the list's own page has: Settings, the
// conversations on the Mac, a new session, and a search. inset: what it keeps clear of at the screen's left edge.
export function Sidebar({ width, inset }: { width: number; inset: number }) {
  const theme = useTheme();
  const st = useMemo(() => styles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const current = openOf(usePathname());
  const [query, setQuery] = useState('');
  return (
    <View style={[st.side, { width, paddingLeft: inset }]}>
      <View style={[st.bar, { paddingTop: insets.top }]}>
        <GearButton />
        <Text style={st.title} numberOfLines={1} accessibilityRole="header">
          {t.sessions}
        </Text>
        <BarButton icon="plus.circle" label={t.newSession} onPress={() => router.push('/new-session')} />
        <BarButton icon="clock.arrow.circlepath" label={t.conversationsOnMac} onPress={() => router.push('/conversations')} />
      </View>
      <TextInput
        style={st.search}
        placeholder={t.search}
        placeholderTextColor={theme.c.muted}
        value={query}
        onChangeText={setQuery}
        clearButtonMode="while-editing"
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <SessionList query={query} current={current} />
    </View>
  );
}

// How far one step of VoiceOver's swipe up or down moves the list's edge.
const STEP = 40;
const HANDLE = 20;

// The line between the list and the page, dragged to make the list wider or narrower; a double tap puts the
// list back at its own width. inset: what the list keeps clear of at the window's left edge.
export function ListDivider({ split, inset }: { split: Split; inset: number }) {
  const { c } = useTheme();
  const [dragging, setDragging] = useState(false);
  const { least, most } = split;
  const drag = useMemo(() => dividerDrag(inset, least, most, setDragging), [inset, least, most]);
  const step = (by: number) => {
    listWidth.drag(Math.min(Math.max(split.list + by, split.least), split.most));
    listWidth.drop();
  };
  return (
    <View
      style={[d.handle, { left: inset + split.list - HANDLE / 2 }]}
      {...drag.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t.listWidth}
      accessibilityHint={t.listWidthHint}
      accessibilityValue={{ text: String(split.list) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'activate' ? listWidth.reset() : step(e.nativeEvent.actionName === 'increment' ? STEP : -STEP))}
    >
      <View pointerEvents="none" style={[d.line, { backgroundColor: dragging ? c.accent : 'transparent' }]} />
      <View pointerEvents="none" style={[d.grip, { backgroundColor: dragging ? c.accent : c.border }]} />
    </View>
  );
}

// The width follows the finger, wherever on the handle it took hold.
function dividerDrag(inset: number, least: number, most: number, setDragging: (on: boolean) => void) {
  let grab = 0;
  const end = (moved: number) => {
    setDragging(false);
    listWidth.letGo(moved, Date.now());
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      grab = e.nativeEvent.locationX - HANDLE / 2;
      setDragging(true);
    },
    onPanResponderMove: (_, g) => listWidth.drag(Math.min(Math.max(g.moveX - inset - grab, least), most)),
    onPanResponderRelease: (_, g) => end(g.dx),
    onPanResponderTerminate: (_, g) => end(g.dx),
  });
}

const d = StyleSheet.create({
  handle: { position: 'absolute', top: 0, bottom: 0, width: HANDLE, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 2 },
  grip: { width: 5, height: 36, borderRadius: 2.5 },
});

function BarButton({ icon, label, onPress }: { icon: SymbolViewProps['name']; label: string; onPress: () => void }) {
  const theme = useTheme();
  const st = useMemo(() => styles(theme), [theme]);
  return (
    <Pressable style={st.button} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      <SymbolView name={icon} tintColor={theme.c.text} size={24} />
    </Pressable>
  );
}

const styles = ({ c, fs }: Theme) =>
  StyleSheet.create({
    side: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: c.border, backgroundColor: c.bg },
    bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingBottom: 6, backgroundColor: c.bg },
    title: { flex: 1, fontSize: fs(17), fontWeight: '600', color: c.text, textAlign: 'center' },
    button: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
    search: {
      marginHorizontal: 12,
      marginBottom: 8,
      paddingHorizontal: 12,
      height: 36,
      borderRadius: 10,
      backgroundColor: c.surface2,
      color: c.text,
      fontSize: fs(16),
    },
  });
