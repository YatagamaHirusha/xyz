import { useCallback, useEffect, useReducer, useRef } from 'react';
import { api } from '../api';
import type { ChatEvent, ID, Message } from '../api/types';

/**
 * useChat — single-source-of-truth React hook for one match's chat.
 *
 * The component layer talks ONLY to this hook; the hook talks ONLY to
 * `api.getMessages / sendMessage / markRead / subscribeToMatch`. When we
 * swap the mock for a STOMP-backed implementation, this hook does not need
 * to change.
 *
 * Behaviour:
 *   - Loads history on mount.
 *   - Subscribes for live `ChatEvent`s and merges them into local state.
 *   - Marks the conversation read whenever incoming messages arrive (and on mount).
 *   - Exposes `send(text)` which optimistically appends after the server ack.
 *   - Dedupes by message id so an "echo" of an outgoing message from a real
 *     server (which a STOMP backend will send) won't double-render.
 */

type State = {
  messages: Message[];
  status: 'loading' | 'ready' | 'error';
  sending: boolean;
  error: string | null;
};

type Action =
  | { type: 'LOAD_OK'; messages: Message[] }
  | { type: 'LOAD_ERR'; error: string }
  | { type: 'UPSERT'; message: Message }
  | { type: 'MARK_READ'; readerId: ID; upToMessageId: ID; readAt: string }
  | { type: 'SEND_START' }
  | { type: 'SEND_DONE'; message: Message }
  | { type: 'SEND_ERR'; error: string };

const initial: State = { messages: [], status: 'loading', sending: false, error: null };

function upsert(messages: Message[], incoming: Message): Message[] {
  const idx = messages.findIndex((m) => m.id === incoming.id);
  if (idx === -1) return [...messages, incoming];
  // Preserve order; merge updates (e.g. readAt landing later).
  const next = messages.slice();
  next[idx] = { ...next[idx], ...incoming };
  return next;
}

function applyRead(
  messages: Message[],
  readerId: ID,
  upToMessageId: ID,
  readAt: string,
): Message[] {
  const target = messages.find((m) => m.id === upToMessageId);
  if (!target) return messages;
  const cutoff = new Date(target.sentAt).getTime();
  return messages.map((m) => {
    if (m.senderId === readerId) return m; // reader's own messages aren't affected
    if (m.readAt) return m;
    if (new Date(m.sentAt).getTime() > cutoff) return m;
    return { ...m, readAt };
  });
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'LOAD_OK':
      return { ...state, status: 'ready', messages: action.messages, error: null };
    case 'LOAD_ERR':
      return { ...state, status: 'error', error: action.error };
    case 'UPSERT':
      return { ...state, messages: upsert(state.messages, action.message) };
    case 'MARK_READ':
      return {
        ...state,
        messages: applyRead(
          state.messages,
          action.readerId,
          action.upToMessageId,
          action.readAt,
        ),
      };
    case 'SEND_START':
      return { ...state, sending: true, error: null };
    case 'SEND_DONE':
      return { ...state, sending: false, messages: upsert(state.messages, action.message) };
    case 'SEND_ERR':
      return { ...state, sending: false, error: action.error };
    default:
      return state;
  }
}

export interface UseChatResult extends State {
  send: (text: string) => Promise<void>;
}

export function useChat(matchId: ID, currentUserId: ID): UseChatResult {
  const [state, dispatch] = useReducer(reducer, initial);
  // Keep a stable ref to the latest currentUserId for the subscription handler.
  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const list = await api.getMessages(matchId);
        if (cancelled) return;
        dispatch({ type: 'LOAD_OK', messages: list });
        // Mark anything already on screen as read on our side.
        api.markRead(matchId).catch(() => {});
      } catch (err) {
        if (cancelled) return;
        dispatch({
          type: 'LOAD_ERR',
          error: err instanceof Error ? err.message : 'Could not load chat.',
        });
      }
    })();

    const unsubscribe = api.subscribeToMatch(matchId, (event: ChatEvent) => {
      if (event.type === 'message') {
        dispatch({ type: 'UPSERT', message: event.message });
        // Auto-mark read if the new message is from the other user.
        if (event.message.senderId !== currentUserIdRef.current) {
          api.markRead(matchId).catch(() => {});
        }
      } else if (event.type === 'read') {
        dispatch({
          type: 'MARK_READ',
          readerId: event.readerId,
          upToMessageId: event.upToMessageId,
          readAt: event.readAt,
        });
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [matchId]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      dispatch({ type: 'SEND_START' });
      try {
        const msg = await api.sendMessage({ matchId, text: trimmed });
        dispatch({ type: 'SEND_DONE', message: msg });
      } catch (err) {
        dispatch({
          type: 'SEND_ERR',
          error: err instanceof Error ? err.message : 'Could not send.',
        });
      }
    },
    [matchId],
  );

  return { ...state, send };
}
