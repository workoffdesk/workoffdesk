import { t } from '@workoffdesk/i18n';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, usePathname, useRootNavigationState, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onPage, pageBeforeReopen, useAppUpdates } from '../appUpdate';
import { ErrorScreen, sayUncaughtErrors } from '../errors';
import { PageFrameContext, PageSidesContext, useLogin, useSplit } from '../hooks';
import type { PageFrame } from '../pageFrame';
import { openingOf } from '../split';
import { ListDivider, Sidebar } from '../components/Sidebar';
import { MacTooOld } from '../MacTooOld';
import { VideoPlayer } from '../components/VideoPlayer';
import { useNotifications } from '../notifications';
import { useTheme } from '../theme';

sayUncaughtErrors();
export { ErrorScreen as ErrorBoundary };

// A session opened from a link or a notification has the list under it, for Back to go to.
export const unstable_settings = { initialRouteName: 'index' };

// Signed in, the sessions and what hangs off them; signed out, only the login.
export default function RootLayout() {
  const { c, dark, fs } = useTheme();
  const login = useLogin();
  const signedIn = !!login;
  useAppUpdates();
  const path = usePathname();
  useNotifications(signedIn, path);
  const navReady = !!useRootNavigationState()?.key;
  const split = useSplit();
  const { left, right } = useSafeAreaInsets();
  const [page, setPage] = useState<PageFrame | null>(null);
  const beside = signedIn && split;
  const sides = { left: beside ? 0 : left, right };
  useEffect(() => onPage(path), [path]);
  useEffect(() => {
    if (!navReady || !signedIn) return;
    const before = pageBeforeReopen();
    if (before && before !== '/') router.push(before as Href);
  }, [navReady, signedIn]);
  // From one account to another, the pages start afresh from the new one's sessions.
  const token = login?.token;
  const shown = useRef(token);
  useEffect(() => {
    const was = shown.current;
    shown.current = token;
    if (was && token && was !== token && router.canDismiss()) router.dismissAll();
  }, [token]);
  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.accent, background: c.bg, card: c.surface, text: c.text, border: c.border },
  };
  return (
    <KeyboardProvider>
      <ThemeProvider value={navTheme}>
        <StatusBar style="auto" />
        {/* On a wide screen the session list stays on the left; the stack keeps its place in the tree, so
            opening the screen out or folding it keeps what is open. Every page reaches the screen's edges, its
            contents clear of the camera, the rounded corners and a status bar beside the screen. */}
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: c.bg }}>
          {beside && <Sidebar width={left + split.list} inset={left} />}
          <View style={{ flex: 1 }} onLayout={(e) => setPage({ x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width })}>
            <PageFrameContext.Provider value={page}>
              <PageSidesContext.Provider value={sides}>
                <Stack
                  screenOptions={{
                    headerStyle: { backgroundColor: c.surface },
                    headerTintColor: c.text,
                    headerTitleStyle: { color: c.text, fontSize: fs(17) },
                    headerBackButtonDisplayMode: 'minimal',
                    contentStyle: { backgroundColor: c.bg, paddingLeft: sides.left, paddingRight: sides.right },
                    animation: openingOf(split),
                  }}
                >
                  <Stack.Protected guard={signedIn}>
                    <Stack.Screen name="index" options={{ title: t.sessions, headerShown: false }} />
                    <Stack.Screen name="session/[id]" options={{ title: t.session, headerShown: false }} />
                    <Stack.Screen name="settings" options={{ title: t.settings, headerShown: false }} />
                    <Stack.Screen name="mac" options={{ title: t.thisMac, headerShown: false }} />
                    <Stack.Screen name="new-session" options={{ title: t.newSession, headerShown: false, presentation: 'modal', animation: 'default' }} />
                    <Stack.Screen name="conversations" options={{ title: t.conversationsOnMac, headerShown: false }} />
                    <Stack.Screen name="claude/[sid]" options={{ title: t.macSession, headerShown: false }} />
                    <Stack.Screen name="codex/[sid]" options={{ title: t.macSession, headerShown: false }} />
                    <Stack.Screen name="claude/[sid]/agents/[tool]" options={{ title: t.subagent, headerShown: false }} />
                    <Stack.Screen name="add-account" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'default' }} />
                  </Stack.Protected>
                  <Stack.Protected guard={!signedIn}>
                    <Stack.Screen name="login" options={{ headerShown: false }} />
                  </Stack.Protected>
                </Stack>
              </PageSidesContext.Provider>
            </PageFrameContext.Provider>
          </View>
          {beside && <ListDivider split={split} inset={left} />}
        </View>
        {signedIn && <VideoPlayer />}
        {signedIn && <MacTooOld />}
      </ThemeProvider>
    </KeyboardProvider>
  );
}
