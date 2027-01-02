import { t } from '@workoffdesk/i18n';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAcrossPage, useSessions } from '../hooks';
import { useTheme, type Theme } from '../theme';
import { SearchField } from './SearchField';
import { GearButton } from './SessionList';
import { Aura, RoundButton } from './ui';

// The session list's bar, the same on its own page and beside a page: the title, how many sessions there are and
// how many wait for you, Settings, the conversations on the Mac, a new session, and a search under it.
export function ListBar({ query, onQuery }: { query: string; onQuery: (text: string) => void }) {
  const theme = useTheme();
  const st = useMemo(() => styles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const across = useAcrossPage();
  const sessions = useSessions();
  const running = sessions?.filter((s) => s.status !== 'ended');
  return (
    <View style={across}>
      <Aura />
      <View style={[st.bar, { paddingTop: insets.top + 10 }]}>
        <View style={st.titles}>
          <Text style={st.title} numberOfLines={1} accessibilityRole="header">
            {t.sessions}
          </Text>
          {!!running?.length && (
            <Text style={st.count} numberOfLines={1}>
              {t.sessionCount(running.length, running.filter((s) => s.status === 'waiting').length)}
            </Text>
          )}
        </View>
        <GearButton />
        <RoundButton icon="clock.arrow.circlepath" label={t.conversationsOnMac} onPress={() => router.push('/conversations')} />
        <RoundButton icon="plus" label={t.newSession} onPress={() => router.push('/new-session')} />
      </View>
      <SearchField value={query} onChangeText={onQuery} />
    </View>
  );
}

const styles = ({ c, fs }: Theme) =>
  StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 4 },
    titles: { flex: 1, minWidth: 0, gap: 2 },
    title: { fontSize: fs(32), fontWeight: '700', color: c.text },
    count: { fontSize: fs(13), color: c.muted },
  });
