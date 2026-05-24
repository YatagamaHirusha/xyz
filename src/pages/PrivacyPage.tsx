import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { ApiError } from '../api/types';
import type { PhotoVisibility, PrivacySettings } from '../api/types';

interface VisibilityOption {
  value: PhotoVisibility;
  label: string;
  description: string;
}

const VISIBILITY_OPTIONS: VisibilityOption[] = [
  {
    value: 'BLURRED',
    label: 'Blur my photos until we match',
    description:
      'People you’re shown to will see your photos blurred. They’ll only become clear after you both like each other. Most people in Sri Lanka start here — it’s the safest default.',
  },
  {
    value: 'MATCHES_ONLY',
    label: 'Show my photos only after we match',
    description:
      'Your photos aren’t shown at all until you’ve mutually matched. People decide based on your bio and a few honest details first.',
  },
];

export default function PrivacyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const isOnboarding = location.pathname.startsWith('/onboarding');

  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Mock-only: in a real build this would come from the user's address book
  // through a permissions flow. Keeping it as a textarea is enough to show the
  // shape of the feature.
  const [contactsText, setContactsText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await api.getPrivacy();
        if (!cancelled) setSettings(s);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load settings.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function update<K extends keyof PrivacySettings>(key: K, value: PrivacySettings[K]) {
    setSettings((curr) => (curr ? { ...curr, [key]: value } : curr));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSubmitting(true);
    setError(null);
    try {
      const saved = await api.updatePrivacy(settings);
      setSettings(saved);
      setSavedAt(Date.now());
      if (isOnboarding) {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save changes.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="muted">Loading…</p>;
  if (!settings) {
    return (
      <div className="card">
        <h1>Couldn’t load your privacy settings</h1>
        <p className="muted">{error ?? 'Please try again in a moment.'}</p>
      </div>
    );
  }

  return (
    <div className="privacy">
      <header style={{ marginBottom: '0.75rem' }}>
        {isOnboarding && (
          <p className="muted" style={{ margin: 0 }}>One more step</p>
        )}
        <h1 style={{ marginTop: '0.25rem' }}>Your privacy, your pace</h1>
        <p className="muted">
          Discretion is built in. We default to the most private option for every setting
          below — and you can change any of this any time. We never share your raw answers,
          your scores, or your photos with anyone you haven’t matched with.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="privacy-form">
        {/* ---------- Photo visibility ---------- */}
        <section className="card privacy-section">
          <h2 className="privacy-section__title">Who can see your photos</h2>
          <p className="muted privacy-section__why">
            We know how it feels to worry about being recognised. You decide when your
            face is visible — not us.
          </p>

          <div className="radio-cards">
            {VISIBILITY_OPTIONS.map((opt) => {
              const active = settings.photoVisibility === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`radio-card${active ? ' radio-card--active' : ''}`}
                >
                  <input
                    type="radio"
                    name="photoVisibility"
                    value={opt.value}
                    checked={active}
                    onChange={() => update('photoVisibility', opt.value)}
                    disabled={submitting}
                  />
                  <div>
                    <div className="radio-card__label">{opt.label}</div>
                    <div className="radio-card__hint muted">{opt.description}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </section>

        {/* ---------- Discoverable ---------- */}
        <section className="card privacy-section">
          <div className="toggle-row">
            <div>
              <h2 className="privacy-section__title" style={{ margin: 0 }}>
                Pause being shown to new people
              </h2>
              <p className="muted privacy-section__why" style={{ marginBottom: 0 }}>
                Need a break, or want to focus on the matches you already have? Turn this
                off and you won’t appear in anyone new’s recommendations. Your existing
                matches and chats stay exactly as they are.
              </p>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={settings.discoverable}
                onChange={(e) => update('discoverable', e.target.checked)}
                disabled={submitting}
              />
              <span className="switch__track" aria-hidden />
              <span className="switch__label muted">
                {settings.discoverable ? 'Discoverable' : 'Paused'}
              </span>
            </label>
          </div>
        </section>

        {/* ---------- Hide from contacts ---------- */}
        <section className="card privacy-section">
          <div className="toggle-row">
            <div>
              <h2 className="privacy-section__title" style={{ margin: 0 }}>
                Stay invisible to people you know
              </h2>
              <p className="muted privacy-section__why" style={{ marginBottom: 0 }}>
                If anyone in your contact list is also on Kindred, we’ll quietly hide
                you from each other. Neither side ever sees the other’s name. Recommended
                for everyone — especially if your work, family or community is closely
                connected.
              </p>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={settings.hideFromContacts}
                onChange={(e) => update('hideFromContacts', e.target.checked)}
                disabled={submitting}
              />
              <span className="switch__track" aria-hidden />
              <span className="switch__label muted">
                {settings.hideFromContacts ? 'On' : 'Off'}
              </span>
            </label>
          </div>

          {settings.hideFromContacts && (
            <label className="field" style={{ marginTop: '1rem' }}>
              <span className="field__label">Your contacts (mock)</span>
              <textarea
                rows={3}
                value={contactsText}
                onChange={(e) => setContactsText(e.target.value)}
                placeholder="Paste a few phone numbers or emails, one per line. (In the real app this will be a permissioned import — we never store the raw list.)"
                disabled={submitting}
              />
              <span className="field__hint muted">
                Demo only. No values are sent to the mock API in this build.
              </span>
            </label>
          )}
        </section>

        {error && <p className="form-error">{error}</p>}
        {savedAt && !error && (
          <p className="form-success">Saved. You can change these any time.</p>
        )}

        <div className="profile-form__actions">
          <button type="submit" className="btn btn--primary btn--full" disabled={submitting}>
            {submitting
              ? 'Saving…'
              : isOnboarding
                ? 'Save and enter Kindred'
                : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
