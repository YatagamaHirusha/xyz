import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { api } from '../api';
import type { CoachContext, CoachMessage } from '../api/types';

const STARTER_PROMPTS: string[] = [
  'My amma keeps asking when I’ll get married. How do I handle it?',
  'I matched with someone of a different religion. How do I tell my parents?',
  'They left me on read for two days. What does it mean?',
];

interface ThreadEntry {
  message: CoachMessage;
  // Follow-up prompts attached to the most recent coach turn.
  followUps?: string[];
}

export default function CoachPage() {
  // Each fresh page load starts a new thread. A real backend will persist this.
  const threadId = useMemo(() => `thread-${Math.random().toString(36).slice(2, 10)}`, []);

  const [entries, setEntries] = useState<ThreadEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [snippet, setSnippet] = useState('');
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-grow composer textarea.
  useLayoutEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  // Auto-scroll messages.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [entries.length, sending]);

  // Focus on mount.
  useEffect(() => {
    taRef.current?.focus();
  }, []);

  async function sendQuestion(text: string, includeSnippet: boolean) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setError(null);
    const userEntry: ThreadEntry = {
      message: {
        id: `local-${Math.random().toString(36).slice(2, 10)}`,
        role: 'USER',
        text: trimmed,
        sentAt: new Date().toISOString(),
      },
    };
    setEntries((curr) => [...curr, userEntry]);
    setDraft('');
    setSending(true);

    const context: CoachContext | undefined =
      includeSnippet && snippet.trim().length > 0
        ? { type: 'conversation_snippet', snippet: snippet.trim() }
        : undefined;

    try {
      const reply = await api.sendCoachMessage({ text: trimmed, threadId, context });
      setEntries((curr) => [
        ...curr,
        { message: reply.message, followUps: reply.suggestedFollowUps },
      ]);
      // After a successful send with a snippet, clear it so it isn't reused silently.
      if (context) {
        setSnippet('');
        setSnippetOpen(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The coach could not respond just now.');
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(draft, true);
    }
  }

  const isEmpty = entries.length === 0;

  return (
    <div className="coach">
      <header className="coach__header">
        <div className="coach__avatar" aria-hidden>K</div>
        <div className="coach__title">
          <div className="coach__name">Coach</div>
          <div className="coach__sub muted">
            Supportive guidance — not therapy. In a crisis, please reach out to a
            qualified counsellor or a Sri Lankan helpline.
          </div>
        </div>
      </header>

      <div className="coach__messages" ref={scrollRef}>
        {isEmpty && (
          <CoachEmpty
            onPick={(text) => {
              void sendQuestion(text, false);
            }}
          />
        )}

        {entries.map((entry, idx) => {
          const mine = entry.message.role === 'USER';
          const isLastCoach = entry.message.role === 'COACH' && idx === entries.length - 1;
          return (
            <div key={entry.message.id}>
              <div className={`bubble-row${mine ? ' bubble-row--mine' : ''}`}>
                <div className={`bubble${mine ? ' bubble--mine' : ''}`}>
                  <p className="bubble__text">{entry.message.text}</p>
                </div>
              </div>

              {isLastCoach && entry.followUps && entry.followUps.length > 0 && (
                <div className="coach__followups">
                  {entry.followUps.map((f) => (
                    <button
                      key={f}
                      type="button"
                      className="chip"
                      onClick={() => {
                        setDraft(f);
                        taRef.current?.focus();
                      }}
                      disabled={sending}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="bubble-row">
            <div className="bubble bubble--thinking" aria-live="polite">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
            </div>
          </div>
        )}
      </div>

      <form
        className="composer coach__composer"
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(draft, true);
        }}
      >
        {error && <p className="form-error composer__error">{error}</p>}

        {snippetOpen && (
          <div className="coach__snippet">
            <label className="field" style={{ marginBottom: '0.4rem' }}>
              <span className="field__label">Conversation snippet</span>
              <textarea
                rows={3}
                value={snippet}
                onChange={(e) => setSnippet(e.target.value)}
                placeholder="Paste a few messages you’d like advice on. Stays between you and the coach."
                disabled={sending}
              />
            </label>
            <button
              type="button"
              className="linklike"
              onClick={() => {
                setSnippet('');
                setSnippetOpen(false);
              }}
              disabled={sending}
            >
              Remove snippet
            </button>
          </div>
        )}

        <div className="composer__row">
          <button
            type="button"
            className={`coach__attach${snippetOpen ? ' coach__attach--active' : ''}`}
            onClick={() => setSnippetOpen((v) => !v)}
            disabled={sending}
            aria-pressed={snippetOpen}
            aria-label="Attach conversation snippet"
            title="Attach a conversation snippet"
          >
            ＋
          </button>
          <textarea
            ref={taRef}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything…"
            disabled={sending}
            className="composer__textarea"
            aria-label="Question for the coach"
          />
          <button
            type="submit"
            className="btn btn--primary composer__send"
            disabled={sending || draft.trim().length === 0}
          >
            {sending ? '…' : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}

function CoachEmpty({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="coach-empty">
      <h2 style={{ margin: '0 0 0.25rem' }}>Hi. I’m here to think with you.</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Bring me anything that’s on your mind — a hard family conversation, a message
        you’re not sure how to send, a feeling you can’t name yet. I’ll try to be
        useful and honest. If something I say doesn’t fit, push back; you know your
        life better than I do.
      </p>
      <p className="muted" style={{ marginTop: '0.75rem', fontSize: '0.85rem' }}>
        Some places people often start:
      </p>
      <div className="coach-empty__prompts">
        {STARTER_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            className="coach-empty__prompt"
            onClick={() => onPick(p)}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}
