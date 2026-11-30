import { t } from '@workoffdesk/i18n';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAcrossPage } from '../hooks';
import { useTheme } from '../theme';
import { CloseButton } from './ui';

// The header of a pushed screen, drawn in the screen itself so all of it goes with the screen when it is swiped
// back; items in the iOS bar stay where they are until the swipe is over.
export function PageHeader({ title, right }: { title: ReactNode; right?: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const across = useAcrossPage();
  return (
    <View style={[s.bar, across, { paddingTop: insets.top, backgroundColor: c.surface, borderBottomColor: c.border }]}>
      <Pressable style={s.side} accessibilityRole="button" accessibilityLabel={t.back} hitSlop={10} onPress={() => router.back()}>
        <SymbolView name="chevron.left" tintColor={c.text} size={24} />
      </Pressable>
      <View style={s.title}>{title}</View>
      <View style={[s.side, s.right]}>{right}</View>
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
  // The bar's height and its items' place, as the list's own bar has them.
  bar: { flexDirection: 'row', alignItems: 'center', paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  side: { minWidth: 56, height: 44, justifyContent: 'center', paddingHorizontal: 24 },
  right: { alignItems: 'flex-end', paddingRight: 26 },
  title: { flex: 1, alignItems: 'center' },
  sheet: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  sheetSide: { width: 44, justifyContent: 'center' },
  sheetEnd: { alignItems: 'flex-end' },
  sheetTitle: { flex: 1, textAlign: 'center', fontWeight: '600' },
});
