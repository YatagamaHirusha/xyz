import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { ApiError } from '../api/types';
import type { Gender, GenderPreference, Language, Profile, RelationshipGoal } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import {
  GENDER_OPTIONS,
  GENDER_PREFERENCE_OPTIONS,
  LANGUAGE_OPTIONS,
  RELATIONSHIP_GOAL_OPTIONS,
  SRI_LANKAN_CITIES,
} from '../data/reference';

const CURRENT_YEAR = new Date().getFullYear();
const MIN_AGE = 18;
const MAX_AGE = 70;

interface PendingPhoto {
  localId: string;
  dataUrl: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export default function ProfileSetupPage() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const [existingProfile, setExistingProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const [bio, setBio] = useState('');
  const [birthYear, setBirthYear] = useState<number | ''>('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [genderPreference, setGenderPreference] = useState<GenderPreference | ''>('');
  const [city, setCity] = useState('');
  const [languages, setLanguages] = useState<Language[]>([]);
  const [relationshipGoal, setRelationshipGoal] = useState<RelationshipGoal | ''>('');

  // Photos already saved on the server.
  const [savedPhotos, setSavedPhotos] = useState<Profile['photos']>([]);
  // Photos picked locally during this session, uploaded on submit.
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await api.getMyProfile();
        if (cancelled) return;
        if (p) {
          setExistingProfile(p);
          setBio(p.bio);
          setBirthYear(p.birthYear || '');
          setGender(p.gender);
          setGenderPreference(p.genderPreference);
          setCity(p.city);
          setLanguages(p.languages);
          setRelationshipGoal(p.relationshipGoal);
          setSavedPhotos(p.photos);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const birthYearOptions = useMemo(() => {
    const start = CURRENT_YEAR - MAX_AGE;
    const end = CURRENT_YEAR - MIN_AGE;
    const years: number[] = [];
    for (let y = end; y >= start; y -= 1) years.push(y);
    return years;
  }, []);

  function toggleLanguage(lang: Language) {
    setLanguages((curr) =>
      curr.includes(lang) ? curr.filter((l) => l !== lang) : [...curr, lang],
    );
  }

  async function handlePhotoInput(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // allow selecting the same file again later
    for (const file of files) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        setPendingPhotos((curr) => [
          ...curr,
          { localId: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, dataUrl },
        ]);
      } catch {
        setError('Couldn’t read that image. Please try another file.');
      }
    }
  }

  function removePending(localId: string) {
    setPendingPhotos((curr) => curr.filter((p) => p.localId !== localId));
  }

  async function removeSaved(photoId: string) {
    try {
      const updated = await api.deletePhoto(photoId);
      setSavedPhotos(updated.photos);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove photo.');
    }
  }

  function validate(): string | null {
    if (bio.trim().length < 20) return 'Tell us a little more in your bio (at least 20 characters).';
    if (!birthYear) return 'Please select your birth year.';
    if (!gender) return 'Please choose how you identify.';
    if (!genderPreference) return 'Please choose who you’d like to meet.';
    if (!city) return 'Please choose your city.';
    if (languages.length === 0) return 'Please pick at least one language.';
    if (!relationshipGoal) return 'Please choose what you’re looking for.';
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      // 1. Create / update the profile fields.
      await api.updateMyProfile({
        bio: bio.trim(),
        birthYear: Number(birthYear),
        gender: gender as Gender,
        genderPreference: genderPreference as GenderPreference,
        city,
        languages,
        relationshipGoal: relationshipGoal as RelationshipGoal,
      });

      // 2. Upload any pending photos. Sequential keeps the mock store consistent.
      for (const p of pendingPhotos) {
        await api.uploadPhoto({ dataUrl: p.dataUrl });
      }

      // 3. Refresh cached user — server flips onboardingComplete on first profile save.
      await refreshUser();

      navigate('/onboarding/privacy', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="muted">Loading…</p>;

  return (
    <div className="profile-setup">
      <header style={{ marginBottom: '1rem' }}>
        <p className="muted" style={{ margin: 0 }}>
          {existingProfile ? 'Edit your profile' : 'Step 2 of 2'}
        </p>
        <h1 style={{ marginTop: '0.25rem' }}>About you</h1>
        <p className="muted">
          A small set of facts to help us find people who actually fit. You can change
          any of this later.
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="profile-form">
        <section className="card profile-form__section">
          <label className="field">
            <span className="field__label">Your bio</span>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A few honest sentences. What do you actually like doing? What kind of partner are you hoping to meet?"
              disabled={submitting}
            />
            <span className="field__hint muted">
              {bio.trim().length} characters · aim for at least 20.
            </span>
          </label>

          <div className="grid-2">
            <label className="field">
              <span className="field__label">Birth year</span>
              <select
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value ? Number(e.target.value) : '')}
                disabled={submitting}
              >
                <option value="">Select…</option>
                {birthYearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field__label">City</span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={submitting}
              >
                <option value="">Select…</option>
                {SRI_LANKAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid-2">
            <label className="field">
              <span className="field__label">I am</span>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                disabled={submitting}
              >
                <option value="">Select…</option>
                {GENDER_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field__label">I’d like to meet</span>
              <select
                value={genderPreference}
                onChange={(e) => setGenderPreference(e.target.value as GenderPreference)}
                disabled={submitting}
              >
                <option value="">Select…</option>
                {GENDER_PREFERENCE_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="field" disabled={submitting}>
            <legend className="field__label">Languages</legend>
            <div className="chips">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = languages.includes(opt.value);
                return (
                  <button
                    type="button"
                    key={opt.value}
                    className={`chip${active ? ' chip--active' : ''}`}
                    onClick={() => toggleLanguage(opt.value)}
                    aria-pressed={active}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="field" disabled={submitting}>
            <legend className="field__label">What you’re looking for</legend>
            <div className="goal-options">
              {RELATIONSHIP_GOAL_OPTIONS.map((opt) => {
                const active = relationshipGoal === opt.value;
                return (
                  <button
                    type="button"
                    key={opt.value}
                    className={`goal-option${active ? ' goal-option--active' : ''}`}
                    onClick={() => setRelationshipGoal(opt.value)}
                    aria-pressed={active}
                  >
                    <span className="goal-option__label">{opt.label}</span>
                    <span className="goal-option__hint muted">{opt.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </section>

        <section className="card profile-form__section">
          <h2 style={{ margin: '0 0 0.25rem' }}>Photos</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Add a few honest photos. By default they’re visible only to your matches —
            you can change that on the next screen.
          </p>

          <div className="photo-grid">
            {savedPhotos.map((p) => (
              <div key={p.id} className="photo-tile">
                <img src={p.url} alt="" />
                <button
                  type="button"
                  className="photo-tile__remove"
                  onClick={() => removeSaved(p.id)}
                  aria-label="Remove photo"
                  disabled={submitting}
                >
                  ×
                </button>
              </div>
            ))}
            {pendingPhotos.map((p) => (
              <div key={p.localId} className="photo-tile photo-tile--pending">
                <img src={p.dataUrl} alt="" />
                <button
                  type="button"
                  className="photo-tile__remove"
                  onClick={() => removePending(p.localId)}
                  aria-label="Remove photo"
                  disabled={submitting}
                >
                  ×
                </button>
              </div>
            ))}

            <label className="photo-tile photo-tile--add">
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoInput}
                disabled={submitting}
                hidden
              />
              <span aria-hidden>＋</span>
              <span className="photo-tile__add-text">Add photo</span>
            </label>
          </div>
        </section>

        {error && <p className="form-error">{error}</p>}

        <div className="profile-form__actions">
          <button
            type="submit"
            className="btn btn--primary btn--full"
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Save and continue'}
          </button>
        </div>
      </form>
    </div>
  );
}
