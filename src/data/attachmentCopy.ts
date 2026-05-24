import type { AttachmentStyle } from '../api/types';

export interface AttachmentCopy {
  /** Display name for the style. */
  title: string;
  /** One-line summary shown under the title. */
  tagline: string;
  /** 2–3 sentence warm description of how this shows up in relationships. */
  description: string;
  /** What kind of partner / dynamic tends to feel good. */
  whatHelps: string;
  /** What we'll do with this in the app — sets the expectation. */
  howKindredUsesIt: string;
}

/**
 * Friendly, non-clinical copy for the attachment-result screen.
 * Reviewed for warmth: no shame, no jargon, no "fix yourself" energy.
 * Each style is described as a real way of loving — not a diagnosis.
 */
export const ATTACHMENT_COPY: Record<AttachmentStyle, AttachmentCopy> = {
  SECURE: {
    title: 'Securely attached',
    tagline: 'Comfortable getting close. Comfortable being apart.',
    description:
      'You tend to give and receive love without keeping score. You can say what you mean, hear what a partner means, and recover from small conflicts without spiralling. Closeness feels good; so does space.',
    whatHelps:
      'Most healthy relationships work for you. You bring out the steadier side of partners who run a little anxious or a little avoidant.',
    howKindredUsesIt:
      'We’ll match you broadly, with a small lean toward people who can meet your steadiness — so it feels like a partnership, not a project.',
  },
  ANXIOUS: {
    title: 'Anxiously attached',
    tagline: 'You love deeply — and you feel it deeply.',
    description:
      'When you’re in, you’re really in. You notice the small shifts: a slow reply, a flatter tone. That sensitivity is part of why you care so well. It can also tip into worry, especially with someone who runs hot and cold.',
    whatHelps:
      'Partners who are consistent and clear. Reassurance that doesn’t need to be asked for. Plans you can count on. With the right person, the worry quiets and your warmth shines.',
    howKindredUsesIt:
      'We’ll prioritise candidates whose own pattern is steady and communicative — and de-prioritise people likely to leave you guessing.',
  },
  AVOIDANT: {
    title: 'Avoidantly attached',
    tagline: 'You value closeness. You value your space more.',
    description:
      'You’re often the calm, self-contained one. You can love someone deeply without wanting to live in their pocket. Independence isn’t a wall — it’s how you keep yourself well.',
    whatHelps:
      'Partners who don’t mistake distance for rejection, who have full lives of their own, and who let connection deepen at a pace you choose.',
    howKindredUsesIt:
      'We’ll favour matches who respect autonomy, communicate without pressure, and are happy to let things grow slowly.',
  },
  FEARFUL: {
    title: 'Fearfully attached',
    tagline: 'You want connection — and you’re careful with it.',
    description:
      'You feel things vividly and you protect yourself well. Wanting closeness and feeling cautious about it isn’t a contradiction; it usually grew out of real experience. Both parts of you make sense.',
    whatHelps:
      'Partners who move steadily, say what they mean, and earn trust without needing it all at once. Safety, not intensity.',
    howKindredUsesIt:
      'We’ll lean strongly toward calm, secure matches and surface compatibility explanations that highlight predictability and care.',
  },
};
