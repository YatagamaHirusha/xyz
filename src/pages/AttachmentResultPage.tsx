import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { AttachmentProfile } from '../api/types';
import { ATTACHMENT_COPY } from '../data/attachmentCopy';
import { useAuth } from '../auth/AuthContext';

export default function AttachmentResultPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState<AttachmentProfile | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>(
    'loading',
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await api.getMyAttachment();
        if (cancelled) return;
        if (!p) {
          // Belt and braces: if there's no result, send the user back to the
          // questionnaire rather than show an empty page.
          setStatus('missing');
          navigate('/onboarding/questionnaire', { replace: true });
          return;
        }
        setProfile(p);
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (status === 'loading' || status === 'missing') {
    return <p className="muted">Loading your result…</p>;
  }

  if (status === 'error' || !profile) {
    return (
      <div className="card">
        <h1>We couldn’t load your result</h1>
        <p className="muted">Please try again in a moment.</p>
      </div>
    );
  }

  const copy = ATTACHMENT_COPY[profile.style];

  // Split the title to italicise the second word for an editorial feel
  // (e.g. "Securely / attached"). Falls back to the whole string if there's
  // no space — copy is currently always two words.
  const [firstWord, ...restWords] = copy.title.split(' ');
  const restTitle = restWords.join(' ');

  return (
    <div className="result">
      <header className="result__hero">
        <p className="eyebrow">Your attachment style</p>
        <h1 className="result__title">
          {firstWord}
          {restTitle && (
            <>
              {' '}
              <span className="result__title-em">{restTitle}</span>
            </>
          )}
        </h1>
        <p className="result__tagline">{copy.tagline}</p>
        <div className="result__hero-rule" aria-hidden />
      </header>

      <section className="result__section">
        <h2>What this usually looks like</h2>
        <p>{copy.description}</p>
      </section>

      <section className="result__section">
        <h2>What tends to feel good</h2>
        <p>{copy.whatHelps}</p>
      </section>

      <section className="result__section result__section--accent">
        <h2>How Kindred uses this</h2>
        <p>{copy.howKindredUsesIt}</p>
        <p className="result__privacy">
          Your raw answers and scores stay private. Other people only ever see a
          plain-language note about how the two of you might fit.
        </p>
      </section>

      <div className="result__cta">
        <Link
          to={profile && !user?.onboardingComplete ? '/onboarding/profile' : '/'}
          className="btn btn--primary btn--full"
        >
          Continue
        </Link>
      </div>
    </div>
  );
}
