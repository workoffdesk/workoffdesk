import { t } from '@workoffdesk/i18n';
import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAcrossPage } from '../hooks';
import { useTheme, type Theme } from '../theme';
import { SearchField } from './SearchField';
import { GearButton } from './SessionList';

// The session list's bar, the same on its own page and beside a page: Settings, the title, a new session, the
// conversations on the Mac, and a search under it.
export function ListBar({ query, onQuery }: { query: string; onQuery: (text: string) => void }) {
  const theme = useTheme();
  const st = useMemo(() => styles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const across = useAcrossPage(12);
  return (
    <>
      <View style={[st.bar, across, { paddingTop: insets.top }]}>
        <GearButton />
        <Text style={st.title} numberOfLines={1} accessibilityRole="header">
          {t.sessions}
        </Text>
        <BarButton icon="plus.circle" label={t.newSession} onPress={() => router.push('/new-session')} />
        <BarButton icon="clock.arrow.circlepath" label={t.conversationsOnMac} onPress={() => router.push('/conversations')} />
      </View>
      <SearchField value={query} onChangeText={onQuery} />
    </>
  );
}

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
    bar: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.bg },
    title: { flex: 1, fontSize: fs(17), fontWeight: '600', color: c.text, textAlign: 'center' },
    button: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  });
