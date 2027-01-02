import type { TermSession } from '@workoffdesk/client/base/api';
import type { ChatState } from '@workoffdesk/client/model/chat';
import type { ChatFeed } from '@workoffdesk/client/chat/chatFeed';
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';
import { auth, chatFeeds, sessionList, storage } from './client';
import { createListWidth } from './listWidth';
import type { PageFrame } from './pageFrame';
import { splitOf } from './split';
import { usePage } from './store';

export const useLogin = () => useSyncExternalStore(auth.subscribe, auth.current);
export const useAccounts = () => useSyncExternalStore(auth.subscribe, auth.accounts);

// The list's width when it stays beside the page, or null for one page at a time (split.ts).
export const listWidth = createListWidth(storage);
export const useSplit = () => {
  const { width, height } = useWindowDimensions();
  return splitOf(width, height, useSyncExternalStore(listWidth.subscribe, listWidth.current));
};

// What the open page keeps clear of on either side: the camera, the rounded corners, a status bar beside the
// screen. A bar across the page is drawn over these too, its contents clear of them (useAcrossPage).
export const PageSidesContext = createContext({ left: 0, right: 0 });

// The style that takes a bar's background across the page to the screen's edges, its contents where the
// page's other contents are, pad further in.
export function useAcrossPage(pad = 0) {
  const { left, right } = useContext(PageSidesContext);
  return { marginLeft: -left, marginRight: -right, paddingLeft: left + pad, paddingRight: right + pad };
}

// The open page's frame across the window, as the root layout lays it out (pageFrame.ts).
export const PageFrameContext = createContext<PageFrame | null>(null);
export const usePageFrame = (): PageFrame => {
  const width = useWindowDimensions().width;
  return useContext(PageFrameContext) ?? { x: 0, width };
};

// The session list, live from /api/events while any screen shows it.
export const useSessions = (): TermSession[] | null => useSyncExternalStore(sessionList.subscribe, sessionList.current);
// Whether that list is what the Mac says now.
export const useListReach = () => useSyncExternalStore(sessionList.subscribe, sessionList.reach);

// A chat as the shared feed reads it (chatFeed.ts): as last shown in this run of the app, then from the Mac.
export function useChat(sessionId: string, url: string) {
  const [chat, setChat] = useState<ChatState | null>(() => chatFeeds.remembered(sessionId));
  const [failed, setFailed] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const feed = useRef<ChatFeed | null>(null);
  const page = usePage();
  useEffect(() => {
    const f = chatFeeds.follow(sessionId, url, { show: setChat, failed: setFailed, loadingOlder: setLoadingOlder }, page);
    feed.current = f;
    return () => {
      f.stop();
      feed.current = null;
    };
  }, [sessionId, url, page]);
  const loadOlder = useCallback(async () => feed.current?.older(() => {}), []);
  return { chat, failed, loadingOlder, loadOlder };
}
