import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api';
import type { Match, Message } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useChat } from '../chat/useChat';

export default function ChatPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { user } = useAuth();

  if (!matchId) return <Navigate to="/matches" replace />;
  if (!user) return null; // RequireAuth guarantees this, but keep TS happy

  return <ChatView matchId={matchId} currentUserId={user.id} />;
}

function ChatView({ matchId, currentUserId }: { matchId: string; currentUserId: string }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);

  // Look up match metadata (name, photo). Small list so a filter is fine; a real
  // backend would expose a getMatch(id) endpoint.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await api.getMatches();
        if (cancelled) return;
        const m = all.find((x) => x.id === matchId);
        if (!m) setMatchError('This match no longer exists.');
        else setMatch(m);
      } catch (err) {
        if (!cancelled) {
          setMatchError(err instanceof Error ? err.message : 'Could not load match.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  const { messages, status, sending, error, send } = useChat(matchId, currentUserId);

  if (matchError) {
    return (
      <div className="card">
        <h1>Couldn’t open this chat</h1>
        <p className="muted">{matchError}</p>
        <Link to="/matches" className="btn btn--ghost" style={{ marginTop: '0.75rem' }}>
          Back to matches
        </Link>
      </div>
    );
  }

  return (
    <div className="chat">
      <ChatHeader match={match} />
      <MessageList
        messages={messages}
        currentUserId={currentUserId}
        loading={status === 'loading'}
        loadError={status === 'error' ? error : null}
      />
      <Composer onSend={send} sending={sending} sendError={error} />
    </div>
  );
}

// ---------- Header ----------

function ChatHeader({ match }: { match: Match | null }) {
  return (
    <header className="chat__header">
      <Link to="/matches" className="chat__back" aria-label="Back to matches">
        ‹
      </Link>
      <div className="chat__avatar">
        {match?.otherPhoto ? (
          <img src={match.otherPhoto.url} alt="" />
        ) : (
          <div className="match-row__avatar-placeholder" aria-hidden>
            {match?.otherDisplayName?.charAt(0) ?? '·'}
          </div>
        )}
      </div>
      <div className="chat__title">
        <div className="chat__name">{match?.otherDisplayName ?? '…'}</div>
        <div className="chat__sub muted">Take your time. Be kind.</div>
      </div>
    </header>
  );
}

// ---------- Message list ----------

interface ListItem {
  kind: 'msg' | 'divider';
  msg?: Message;
  label?: string;
  key: string;
}

const TEN_MINUTES_MS = 10 * 60 * 1000;

function buildListItems(messages: Message[]): ListItem[] {
  const items: ListItem[] = [];
  let lastTime = 0;
  for (const m of messages) {
    const t = new Date(m.sentAt).getTime();
    if (t - lastTime > TEN_MINUTES_MS) {
      items.push({ kind: 'divider', label: formatDivider(m.sentAt), key: `div-${m.id}` });
    }
    items.push({ kind: 'msg', msg: m, key: m.id });
    lastTime = t;
  }
  return items;
}

function formatDivider(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return time;
  if (isYesterday) return `Yesterday · ${time}`;
  return `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} · ${time}`;
}

function formatBubbleTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function MessageList({
  messages,
  currentUserId,
  loading,
  loadError,
}: {
  messages: Message[];
  currentUserId: string;
  loading: boolean;
  loadError: string | null;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const items = useMemo(() => buildListItems(messages), [messages]);

  // Find the index of the most recent outgoing message — used for the "Read" / "Sent" status.
  const lastOutgoingIdx = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].senderId === currentUserId) return i;
    }
    return -1;
  }, [messages, currentUserId]);
  const lastOutgoingId = lastOutgoingIdx >= 0 ? messages[lastOutgoingIdx].id : null;

  // Auto-scroll to bottom when message count changes.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  if (loading) {
    return (
      <div className="chat__messages chat__messages--state">
        <p className="muted">Loading conversation…</p>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="chat__messages chat__messages--state">
        <p className="muted">{loadError}</p>
      </div>
    );
  }
  if (messages.length === 0) {
    return (
      <div className="chat__messages chat__messages--state">
        <p className="muted">
          Say hello — a short, kind first line goes a long way here.
        </p>
      </div>
    );
  }

  return (
    <div className="chat__messages" ref={scrollRef}>
      {items.map((item) => {
        if (item.kind === 'divider') {
          return (
            <div key={item.key} className="chat__divider">
              <span>{item.label}</span>
            </div>
          );
        }
        const m = item.msg!;
        const mine = m.senderId === currentUserId;
        const isLastOutgoing = mine && m.id === lastOutgoingId;
        return (
          <div
            key={item.key}
            className={`bubble-row${mine ? ' bubble-row--mine' : ''}`}
          >
            <div className={`bubble${mine ? ' bubble--mine' : ''}`}>
              <p className="bubble__text">{m.text}</p>
              <span className="bubble__time" aria-hidden>
                {formatBubbleTime(m.sentAt)}
              </span>
            </div>
            {isLastOutgoing && (
              <span className="bubble__status muted" aria-live="polite">
                {m.readAt ? `Read · ${formatBubbleTime(m.readAt)}` : 'Sent'}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Composer ----------

function Composer({
  onSend,
  sending,
  sendError,
}: {
  onSend: (text: string) => Promise<void>;
  sending: boolean;
  sendError: string | null;
}) {
  const [text, setText] = useState('');
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-grow the textarea up to a max height.
  useLayoutEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  async function submit() {
    if (!text.trim() || sending) return;
    const value = text;
    setText('');
    try {
      await onSend(value);
    } catch {
      // hook surfaces errors via sendError; restore draft so the user can retry.
      setText(value);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  }

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {sendError && <p className="form-error composer__error">{sendError}</p>}
      <div className="composer__row">
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Write something kind…"
          disabled={sending}
          className="composer__textarea"
          aria-label="Message"
        />
        <button
          type="submit"
          className="btn btn--primary composer__send"
          disabled={sending || text.trim().length === 0}
        >
          {sending ? '…' : 'Send'}
        </button>
      </div>
    </form>
  );
}
