// Canned coach-reply generator for the mock backend.
//
// Replies are chosen by:
//   1. Detecting a topic in the user's question (and optional snippet).
//   2. Layering in attachment-style awareness (secure / anxious / avoidant /
//      fearful) for the topics where style meaningfully changes the advice.
//   3. Including Sri Lankan relational context where it's actually relevant
//      (family timing, inter-faith / inter-ethnic dynamics, love-vs-arranged
//      tensions, horoscopes, dowry, parents' expectations).
//
// All replies are written to feel like supportive guidance, not therapy, and
// never to diagnose. When this file is replaced with a real LLM call, the
// component layer doesn't change — only `mockApi.sendCoachMessage` swaps.

import type {
  AttachmentProfile,
  AttachmentStyle,
  CoachContext,
  CoachReply,
} from './types';

type Topic =
  | 'family_pressure'
  | 'inter_faith_ethnic'
  | 'tradition'        // horoscopes, dowry, poruwa
  | 'arranged_vs_love'
  | 'anxious_signal'   // left on read, slow replies, etc.
  | 'avoidant_signal'  // partner pulling away
  | 'breakup'
  | 'opener'
  | 'first_meet'
  | 'jealousy'
  | 'general';

function detectTopic(text: string): Topic {
  const t = text.toLowerCase();
  const has = (...words: string[]) => words.some((w) => t.includes(w));

  if (has('horoscope', 'poruwa', 'dowry', 'kundali', 'rahu'))
    return 'tradition';
  if (
    has(
      'arranged',
      'proposal',
      'love marriage',
      'love-marriage',
      'love or arranged',
      'pavul yojanawa',
    )
  )
    return 'arranged_vs_love';
  if (
    has(
      'parents',
      'family',
      'amma',
      'thatha',
      'appa',
      'ammi',
      'aiya',
      'akka',
      'aunty',
      'uncle',
      'mother',
      'father',
      'pressure to marry',
      'when are you getting married',
      'getting late',
    )
  )
    return 'family_pressure';
  if (
    has(
      'buddhist',
      'hindu',
      'muslim',
      'christian',
      'catholic',
      'sinhala',
      'tamil',
      'inter-faith',
      'interfaith',
      'inter-ethnic',
      'mixed marriage',
      'different religion',
      'different community',
    )
  )
    return 'inter_faith_ethnic';
  if (has('left on read', 'seen', 'not replying', 'slow to reply', 'ignoring me', 'ghosted'))
    return 'anxious_signal';
  if (has('pulling away', 'distant', 'cold', 'needs space', 'gone quiet'))
    return 'avoidant_signal';
  if (has('break up', 'breakup', 'broke up', 'split up', 'leaving me', 'ended it'))
    return 'breakup';
  if (
    has(
      'first message',
      'opener',
      'what should i say first',
      'how do i start',
      'how do i open',
      'icebreaker',
    )
  )
    return 'opener';
  if (has('first date', 'first meet', 'meeting in person', 'meet up', 'first coffee'))
    return 'first_meet';
  if (has('jealous', 'suspicious', 'checking their phone', 'who is she', 'who is he'))
    return 'jealousy';
  return 'general';
}

const styleNudge = (style?: AttachmentStyle): string => {
  switch (style) {
    case 'SECURE':
      return 'You already tend to handle this kind of thing steadily — trust that instinct.';
    case 'ANXIOUS':
      return 'Notice if your chest tightens while you read this. That tightness is information, not a verdict.';
    case 'AVOIDANT':
      return 'Your first instinct may be to handle this alone or to pull back. Try the smaller, warmer move instead.';
    case 'FEARFUL':
      return 'It’s normal for you to feel both wanting to lean in and wanting to step back at the same time. Both can be true.';
    default:
      return 'Take your time with this. There’s no rush to figure it all out today.';
  }
};

interface Crafted {
  text: string;
  followUps: string[];
}

function craft(topic: Topic, style: AttachmentStyle | undefined, hasSnippet: boolean): Crafted {
  switch (topic) {
    case 'family_pressure': {
      const opener =
        style === 'ANXIOUS'
          ? 'Family pressure can amplify the fear of being left behind — and that fear quietly pushes people to settle for less than they actually want.'
          : style === 'AVOIDANT'
            ? 'When family conversations about marriage get loud, the easiest move is distance. The cost is that distance often reads as dismissal to people who love you.'
            : style === 'FEARFUL'
              ? 'Family pressure on top of the part of you that wants closeness AND fears it can feel paralysing. That makes sense — both are real.'
              : 'In Sri Lankan families, the marriage-timing conversation tends to start earlier than feels comfortable, and it usually comes from love, not malice.';
      const middle =
        'One sentence often shifts these conversations more than ten: “I want this to be right more than I want it to be quick.” Said warmly, it lets parents feel heard without giving them a deadline you don’t mean.';
      const close = styleNudge(style);
      return {
        text: `${opener}\n\n${middle}\n\n${close}`,
        followUps: [
          'How do I say that without sounding defensive?',
          'My amma keeps comparing me to my cousins — help.',
          'Should I introduce someone I’m not sure about yet?',
        ],
      };
    }

    case 'arranged_vs_love': {
      return {
        text: `The arranged-versus-love framing in Sri Lanka isn’t actually a binary — most healthy relationships here are some blend of the two. Family involvement at the right moment can be a gift; family involvement at the wrong moment can crush something fragile.\n\nA useful question to sit with: what would I want my parents to know first about this person, and when? You don’t owe anyone an introduction before you’re ready — and you don’t owe yourself secrecy either.\n\n${styleNudge(style)}`,
        followUps: [
          'When is the right time to tell my parents?',
          'They’ve already sent me a proposal — how do I respond?',
          'Can I do both — date someone and still consider proposals?',
        ],
      };
    }

    case 'inter_faith_ethnic': {
      const opener =
        'Inter-faith and inter-ethnic relationships in Sri Lanka tend to live or die on what the two of you build together before either family is involved.';
      const middle =
        'Get specific with each other early, while it still feels easy: what would a wedding actually look like? What would Sundays look like? If children come, what gets taught at home? Specificity here is a form of kindness — it prevents the slow drift of mismatched assumptions.';
      const close =
        style === 'ANXIOUS'
          ? 'When the stakes are this high, anxiety can show up as constant checking — “are we okay, are we okay”. Replace that with concrete questions: “how have you handled your family’s expectations so far?” Concrete questions get concrete answers.'
          : style === 'AVOIDANT'
            ? 'It’s tempting to keep the relationship quiet from your family to avoid the hard conversation. That short-term peace usually compounds into a much bigger reckoning later. Even one trusted family member knowing changes the weight you carry.'
            : styleNudge(style);
      return {
        text: `${opener}\n\n${middle}\n\n${close}`,
        followUps: [
          'How do I bring up religion without scaring them off?',
          'My parents will not approve. What do I do?',
          'Have other Sri Lankan couples actually made this work?',
        ],
      };
    }

    case 'tradition': {
      return {
        text: `Horoscopes, poruwa rituals, dowry conversations — these things mean very different things to different families, even within the same community. Before you push back or accommodate, find out what it specifically means to the person asking. Sometimes “we need to check the horoscope” is shorthand for “we want to feel like we did right by our child.”\n\nIf you’re the one being asked to compromise on a tradition that matters to you, name it clearly and early. Resentment about traditions is one of the heaviest things a couple can carry.\n\n${styleNudge(style)}`,
        followUps: [
          'My family insists on a horoscope match. Do I have to agree?',
          'How do I talk about dowry without offending anyone?',
          'I don’t want a traditional wedding — is that okay to say?',
        ],
      };
    }

    case 'anxious_signal': {
      return {
        text: `When someone’s reply is slower than your hope, your nervous system writes a story in the gap. That story almost never matches what the other person was actually doing — they were in a meeting, with family, on the bus.\n\nA practical rule: give a slow reply 24 hours before deciding what it means. If after 24 hours you still feel uneasy, name the feeling honestly rather than testing them. “I’ve been making up stories in my head — wanted to just check in” is disarmingly effective.\n\n${styleNudge(style ?? 'ANXIOUS')}`,
        followUps: [
          'How do I stop checking the app every 10 minutes?',
          'Is it okay to say “I felt anxious when…”?',
          'They replied. Now I’m overthinking my next message.',
        ],
      };
    }

    case 'avoidant_signal': {
      return {
        text: `When someone pulls back, it’s usually a self-regulation move, not a verdict on you. The instinct to chase or to punish almost always backfires. The thing that tends to land best is something like: “I noticed you’ve been quieter. No pressure — I’m here when you want to talk.”\n\nThen actually be there when they come back, without making them earn it. People return faster to places they don’t have to defend themselves at.\n\n${styleNudge(style)}`,
        followUps: [
          'How long do I wait before checking in?',
          'What if they never come back?',
          'I want to give space without disappearing — help.',
        ],
      };
    }

    case 'breakup': {
      return {
        text: `I’m sorry. Endings — even ones we choose — leave the body in a kind of shock. Some things that tend to help in the first 72 hours:\n\n• Don’t make big decisions yet. Not about reaching out, not about deleting things.\n• Tell one person you trust, in plain words.\n• Eat something. Sleep, even badly. Move your body a little.\n\nThis isn’t advice about whether the relationship was right or wrong — that question gets clearer with a bit of distance. ${styleNudge(style)}`,
        followUps: [
          'Should I respond if they message me?',
          'How do I stop replaying our last conversation?',
          'When does it stop hurting?',
        ],
      };
    }

    case 'opener': {
      return {
        text: `Skip “hi”. Pick one specific thing from their bio or photos and ask one real question about it. “I noticed you mentioned kottu — where do you actually go?” lands better than “hey, how’s your week?” every single time.\n\nKeep it short. Two sentences max for a first message. Make it easy for them to reply with one sentence too.\n\n${styleNudge(style)}`,
        followUps: [
          'Give me an example for someone who loves hiking.',
          'What if their bio is really short?',
          'How long do I wait if they don’t reply?',
        ],
      };
    }

    case 'first_meet': {
      return {
        text: `For a first meet in Sri Lanka, somewhere public, lit, and easy to leave is the right answer — a café or a walk by the lake. Aim for 60–90 minutes. Long enough to actually talk, short enough that nobody is performing energy they don’t have.\n\nTell one person where you’re going. That’s not paranoia — it’s a small habit that lets you relax more during the meet itself.\n\n${styleNudge(style)}`,
        followUps: [
          'What should I wear?',
          'How do I keep the conversation going?',
          'When should I follow up afterwards?',
        ],
      };
    }

    case 'jealousy': {
      return {
        text: `Jealousy usually has two parts: a real thing your gut is picking up on, and an old story your nervous system replays whenever a similar shape shows up. Both are worth listening to, but they need different responses.\n\nBefore you confront, write down which specific behaviour is bothering you (not “they’re acting weird” — be specific). If you can’t name a behaviour, the work is internal first. If you can, bring it up early and as small as possible: “When X happened, I noticed I felt Y. Can we talk about it?”\n\n${styleNudge(style)}`,
        followUps: [
          'How do I bring this up without sounding accusatory?',
          'Is it ever okay to ask to see their phone?',
          'I’ve been here before. How do I not repeat the pattern?',
        ],
      };
    }

    case 'general':
    default: {
      const snippetNote = hasSnippet
        ? '\n\nI’ve read what you pasted — a few things stand out, but I want to make sure I’m responding to what matters to you, not what stood out to me.'
        : '';
      return {
        text: `Thanks for bringing this to me.${snippetNote}\n\nBefore I say anything specific: what would a good outcome look like for you here? Sometimes the most useful thing is just to name that out loud — it sharpens everything that comes after.\n\n${styleNudge(style)}`,
        followUps: [
          'I just want to feel less anxious about this.',
          'I want to know if I should keep talking to them.',
          'I want to know how to say a hard thing kindly.',
        ],
      };
    }
  }
}

/**
 * Public entry. Pure function — given the user's question, optional context,
 * and their own attachment profile, return a `CoachReply`. The real backend
 * will call an LLM instead; the *shape* it returns must match `CoachReply`.
 */
export function buildCoachReply(
  userText: string,
  context: CoachContext | undefined,
  attachment: AttachmentProfile | null,
): CoachReply {
  // Detect on the combined surface so the snippet's content can change the topic.
  const surface = [userText, context?.type === 'conversation_snippet' ? context.snippet : '']
    .filter(Boolean)
    .join('\n');
  const topic = detectTopic(surface);
  const crafted = craft(topic, attachment?.style, !!context);

  return {
    message: {
      id: `coach-${Math.random().toString(36).slice(2, 10)}`,
      role: 'COACH',
      text: crafted.text,
      sentAt: new Date().toISOString(),
    },
    suggestedFollowUps: crafted.followUps,
  };
}
