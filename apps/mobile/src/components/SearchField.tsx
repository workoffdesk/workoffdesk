import { t } from '@workoffdesk/i18n';
import { useMemo } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { useTheme, type Theme } from '../theme';

// The search under a bar the app draws, as the session list beside the page has it.
export function SearchField({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  const theme = useTheme();
  const st = useMemo(() => styles(theme), [theme]);
  return (
    <TextInput
      style={st.search}
      placeholder={t.search}
      placeholderTextColor={theme.c.muted}
      value={value}
      onChangeText={onChangeText}
      clearButtonMode="while-editing"
      autoCorrect={false}
      autoCapitalize="none"
      returnKeyType="search"
    />
  );
}

const styles = ({ c, fs }: Theme) =>
  StyleSheet.create({
    search: {
      marginHorizontal: 12,
      marginVertical: 8,
      paddingHorizontal: 12,
      height: 36,
      borderRadius: 10,
      backgroundColor: c.surface2,
      color: c.text,
      fontSize: fs(16),
    },
  });
