import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Questionnaire, QuestionnaireResponse } from '../api/types';
import { ApiError } from '../api/types';
import { LikertScale } from '../components/LikertScale';
import { useAuth } from '../auth/AuthContext';

const ITEMS_PER_STEP = 3;

export default function QuestionnairePage() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // itemId -> Likert value
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const q = await api.getQuestionnaire();
        if (!cancelled) setQuestionnaire(q);
      } catch (err) {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load questionnaire');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const steps = useMemo(() => {
    if (!questionnaire) return [];
    const chunks = [];
    for (let i = 0; i < questionnaire.items.length; i += ITEMS_PER_STEP) {
      chunks.push(questionnaire.items.slice(i, i + ITEMS_PER_STEP));
    }
    return chunks;
  }, [questionnaire]);

  if (loadError) {
    return (
      <div className="card">
        <h1>Couldn’t load the questionnaire</h1>
        <p className="muted">{loadError}</p>
      </div>
    );
  }

  if (!questionnaire) {
    return <p className="muted">Loading…</p>;
  }

  const currentItems = steps[step] ?? [];
  const totalSteps = steps.length;
  const isLastStep = step === totalSteps - 1;
  const stepComplete = currentItems.every((it) => answers[it.id] !== undefined);
  const progressPct = Math.round(((step + (stepComplete ? 1 : 0)) / totalSteps) * 100);

  async function handleSubmit() {
    if (!questionnaire) return;
    const responses: QuestionnaireResponse[] = questionnaire.items
      .filter((it) => answers[it.id] !== undefined)
      .map((it) => ({ itemId: it.id, value: answers[it.id]! }));

    setSubmitting(true);
    setSubmitError(null);
    try {
      await api.submitResponses(responses);
      // Refresh the cached user so onboardingComplete=true unlocks the rest of the app.
      await refreshUser();
      navigate('/onboarding/result', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) setSubmitError(err.message);
      else setSubmitError('Could not submit your answers. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="questionnaire">
      <header className="questionnaire__header">
        <p className="muted" style={{ margin: 0 }}>
          Step {step + 1} of {totalSteps}
        </p>
        <h1 style={{ marginTop: '0.25rem' }}>How you connect</h1>
        <p className="muted">
          A short, private set of questions. There are no right answers — and your raw
          responses are never shared with anyone else.
        </p>

        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
        >
          <div className="progress__fill" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      <div className="questionnaire__items">
        {currentItems.map((item) => (
          <div key={item.id} className="card questionnaire__item">
            <p className="questionnaire__item-text">{item.text}</p>
            <LikertScale
              min={questionnaire.scale.min}
              max={questionnaire.scale.max}
              minLabel={questionnaire.scale.minLabel}
              maxLabel={questionnaire.scale.maxLabel}
              value={answers[item.id]}
              onChange={(v) => setAnswers((a) => ({ ...a, [item.id]: v }))}
              ariaLabel={item.text}
              disabled={submitting}
            />
          </div>
        ))}
      </div>

      {submitError && <p className="form-error">{submitError}</p>}

      <div className="questionnaire__nav">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0 || submitting}
        >
          Back
        </button>

        {!isLastStep ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setStep((s) => s + 1)}
            disabled={!stepComplete || submitting}
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleSubmit}
            disabled={!stepComplete || submitting}
          >
            {submitting ? 'Reading you…' : 'See my result'}
          </button>
        )}
      </div>
    </div>
  );
}
