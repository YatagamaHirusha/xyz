import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { ApiError, type Match, type MatchCandidate } from '../api/types';
import { RELATIONSHIP_GOAL_OPTIONS, LANGUAGE_OPTIONS } from '../data/reference';

type Status = 'loading' | 'browsing' | 'empty' | 'error';

interface MatchOverlayState {
  match: Match;
}

function goalLabel(goal: MatchCandidate['relationshipGoal']): string {
  return RELATIONSHIP_GOAL_OPTIONS.find((g) => g.value === goal)?.label ?? goal;
}

function languageLabels(codes: MatchCandidate['languages']): string[] {
  return codes.map(
    (c) => LANGUAGE_OPTIONS.find((l) => l.value === c)?.label ?? c,
  );
}

export default function DiscoverPage() {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const [matchOverlay, setMatchOverlay] = useState<MatchOverlayState | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await api.getDiscover();
        if (cancelled) return;
        setCandidates(list);
        setIndex(0);
        setStatus(list.length === 0 ? 'empty' : 'browsing');
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load Discover.');
          setStatus('error');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const current = status === 'browsing' ? candidates[index] : undefined;

  function advance() {
    if (index + 1 >= candidates.length) {
      setStatus('empty');
    } else {
      setIndex((i) => i + 1);
    }
  }

  async function handlePass() {
    if (!current || acting) return;
    setActing(true);
    try {
      await api.pass(current.candidateId);
      advance();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not pass.');
    } finally {
      setActing(false);
    }
  }

  async function handleLike() {
    if (!current || acting) return;
    setActing(true);
    try {
      const outcome = await api.like(current.candidateId);
      if (outcome.matched) {
        setMatchOverlay({ match: outcome.match });
      } else {
        advance();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not like.');
    } finally {
      setActing(false);
    }
  }

  function dismissMatchOverlay() {
    setMatchOverlay(null);
    advance();
  }

  return (
    <div className="discover">
      <header className="discover__header">
        <p className="eyebrow">Today’s set</p>
        <h1 className="discover__title">A few people, considered.</h1>
        <p className="discover__lede">
          Quality over quantity. Come back tomorrow for a fresh, small set —
          chosen with care, not by an endless scroll.
        </p>
      </header>

      {status === 'loading' && <p className="muted">Looking for people for you…</p>}

      {status === 'error' && (
        <div className="card">
          <h2>We couldn’t load Discover</h2>
          <p className="muted">{error}</p>
        </div>
      )}

      {status === 'browsing' && current && (
        <>
          <p className="muted discover__counter">
            {index + 1} of {candidates.length}
          </p>
          <CandidateCard candidate={current} disabled={acting || !!matchOverlay} />
          <div className="discover__actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handlePass}
              disabled={acting || !!matchOverlay}
            >
              Pass
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleLike}
              disabled={acting || !!matchOverlay}
            >
              Like
            </button>
          </div>
        </>
      )}

      {status === 'empty' && <DiscoverEmpty />}

      {matchOverlay && (
        <MatchOverlay
          match={matchOverlay.match}
          onSayHello={() => {
            setMatchOverlay(null);
            navigate(`/chat/${matchOverlay.match.id}`);
          }}
          onKeepBrowsing={dismissMatchOverlay}
        />
      )}
    </div>
  );
}

// ---------- subcomponents ----------

function CandidateCard({
  candidate,
  disabled,
}: {
  candidate: MatchCandidate;
  disabled?: boolean;
}) {
  const photo = candidate.photos[0];
  const hasCompat =
    typeof candidate.compatibilityScore === 'number' &&
    !!candidate.compatibilityExplanation;
  const compatPercent = hasCompat
    ? Math.round((candidate.compatibilityScore as number) * 100)
    : null;

  return (
    <article className={`candidate-card${disabled ? ' candidate-card--disabled' : ''}`}>
      <div className="candidate-card__photo">
        {photo ? (
          <img
            src={photo.url}
            alt=""
            className={candidate.photosBlurred ? 'candidate-card__img candidate-card__img--blurred' : 'candidate-card__img'}
          />
        ) : (
          <div className="candidate-card__img candidate-card__img--placeholder" />
        )}
        {candidate.photosBlurred && (
          <div className="candidate-card__blur-note">
            Photos visible after you both like each other
          </div>
        )}
        <div className="candidate-card__photo-overlay">
          <div className="candidate-card__name">
            {candidate.displayName}, {candidate.age}
          </div>
          <div className="candidate-card__city">{candidate.city}</div>
        </div>
      </div>

      <div className="candidate-card__body">
        {hasCompat ? (
          <div className="compat">
            <div className="compat__readout" aria-hidden>
              <span className="compat__number">{compatPercent}</span>
              <span className="compat__sup">%</span>
            </div>
            <div className="compat__meta">
              <p className="eyebrow compat__label">Compatibility</p>
              <p className="compat__explanation">
                {candidate.compatibilityExplanation}
              </p>
            </div>
          </div>
        ) : (
          <div className="compat compat--missing">
            <p className="eyebrow compat__label">Compatibility</p>
            <p className="compat__explanation">
              <Link to="/onboarding/questionnaire">Complete the questionnaire</Link>{' '}
              to see how the two of you fit.
            </p>
          </div>
        )}

        <p className="candidate-card__bio">{candidate.bio}</p>

        <dl className="meta">
          <div>
            <dt>Looking for</dt>
            <dd>{goalLabel(candidate.relationshipGoal)}</dd>
          </div>
          <div>
            <dt>Speaks</dt>
            <dd>{languageLabels(candidate.languages).join(', ')}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

function DiscoverEmpty() {
  return (
    <div className="card discover-empty">
      <h2 style={{ marginBottom: '0.25rem' }}>That’s your set for today.</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        We don’t do endless. Come back tomorrow for a fresh, considered set —
        or take a moment to message someone you’ve already matched with.
      </p>
      <Link to="/matches" className="btn btn--primary" style={{ marginTop: '0.75rem' }}>
        See your matches
      </Link>
    </div>
  );
}

function MatchOverlay({
  match,
  onSayHello,
  onKeepBrowsing,
}: {
  match: Match;
  onSayHello: () => void;
  onKeepBrowsing: () => void;
}) {
  return (
    <div className="match-overlay" role="dialog" aria-modal="true">
      <div className="match-overlay__panel">
        <p className="muted" style={{ margin: 0 }}>It’s mutual</p>
        <h2 style={{ margin: '0.25rem 0 0.5rem' }}>
          You matched with {match.otherDisplayName}
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Take your time. A short, kind first message goes a long way.
        </p>
        <div className="match-overlay__actions">
          <button type="button" className="btn btn--ghost" onClick={onKeepBrowsing}>
            Keep browsing
          </button>
          <button type="button" className="btn btn--primary" onClick={onSayHello}>
            Say hello
          </button>
        </div>
      </div>
    </div>
  );
}
