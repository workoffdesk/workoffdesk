import { t } from '@workoffdesk/i18n';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAcrossPage } from '../hooks';
import { useTheme } from '../theme';
import { Aura, CloseButton, RoundButton } from './ui';

// The header of a pushed screen, drawn in the screen itself so all of it goes with the screen when it is swiped
// back; items in the iOS bar stay where they are until the swipe is over. A round Back, the title beside it, and
// whatever the page puts at the end, over the glow the list's bar has.
export function PageHeader({ title, right }: { title: ReactNode; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const across = useAcrossPage(16);
  return (
    <View style={[s.bar, across, { paddingTop: insets.top + 8 }]}>
      <Aura />
      <RoundButton icon="chevron.left" label={t.back} onPress={() => router.back()} />
      <View style={s.title}>{title}</View>
      {right}
    </View>
  );
}

// The header of a sheet: Back while a step is open over its first, the title, and the round ✕ that closes it.
export function SheetHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  const { c, fs } = useTheme();
  return (
    <View style={[s.sheet, { backgroundColor: c.bg }]}>
      <View style={s.sheetSide}>
        {onBack && (
          <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={10} onPress={onBack}>
            <SymbolView name="chevron.left" tintColor={c.text} size={22} />
          </Pressable>
        )}
      </View>
      <Text style={[s.sheetTitle, { color: c.text, fontSize: fs(17) }]} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={[s.sheetSide, s.sheetEnd]}>
        <CloseButton onPress={() => router.back()} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 10 },
  title: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  sheet: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  sheetSide: { width: 44, justifyContent: 'center' },
  sheetEnd: { alignItems: 'flex-end' },
  sheetTitle: { flex: 1, textAlign: 'center', fontWeight: '600' },
});
