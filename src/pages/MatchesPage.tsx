import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ApiError, type Match } from '../api/types';

function relativeTime(iso?: string): string {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  return `${weeks}w ago`;
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await api.getMatches();
        if (!cancelled) setMatches(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load matches.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="matches">
      <header style={{ marginBottom: '1rem' }}>
        <h1 style={{ marginBottom: '0.25rem' }}>Your matches</h1>
        <p className="muted" style={{ margin: 0 }}>
          People you’ve mutually liked. Take your time — there’s no clock.
        </p>
      </header>

      {error && (
        <div className="card">
          <p className="muted">{error}</p>
        </div>
      )}

      {!error && matches === null && <p className="muted">Loading…</p>}

      {!error && matches && matches.length === 0 && (
        <div className="card">
          <h2 style={{ marginBottom: '0.25rem' }}>No matches yet</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Your daily Discover set is the way matches happen here.
          </p>
          <Link to="/discover" className="btn btn--primary" style={{ marginTop: '0.5rem' }}>
            Go to Discover
          </Link>
        </div>
      )}

      {!error && matches && matches.length > 0 && (
        <ul className="match-list">
          {matches.map((m) => {
            const sortedAt = m.lastMessageAt ?? m.matchedAt;
            return (
              <li key={m.id}>
                <Link to={`/chat/${m.id}`} className="match-row">
                  <div className="match-row__avatar">
                    {m.otherPhoto ? (
                      <img src={m.otherPhoto.url} alt="" />
                    ) : (
                      <div className="match-row__avatar-placeholder" aria-hidden>
                        {m.otherDisplayName.charAt(0)}
                      </div>
                    )}
                  </div>
                  <div className="match-row__main">
                    <div className="match-row__top">
                      <span className="match-row__name">{m.otherDisplayName}</span>
                      <span className="match-row__time muted">
                        {relativeTime(sortedAt)}
                      </span>
                    </div>
                    <div className="match-row__preview muted">
                      {m.lastMessagePreview ?? 'Say hello.'}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
