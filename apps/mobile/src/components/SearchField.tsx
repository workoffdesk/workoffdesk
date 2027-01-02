import { t } from '@workoffdesk/i18n';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTheme, type Theme } from '../theme';

// The search under a bar the app draws, as the session list beside the page has it.
export function SearchField({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  const theme = useTheme();
  const st = useMemo(() => styles(theme), [theme]);
  return (
    <View style={st.field}>
      <SymbolView name="magnifyingglass" tintColor={theme.c.muted} size={16} />
      <TextInput
        style={st.input}
        placeholder={t.search}
        placeholderTextColor={theme.c.muted}
        value={value}
        onChangeText={onChangeText}
        clearButtonMode="while-editing"
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
    </View>
  );
}

const styles = ({ c, fs }: Theme) =>
  StyleSheet.create({
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 16,
      marginTop: 12,
      paddingHorizontal: 12,
      height: 40,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    input: { flex: 1, height: 40, color: c.text, fontSize: fs(15) },
  });
