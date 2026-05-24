// In-memory mock implementation of the Api interface.
// Returns realistic fake data with small simulated network delays.
// Do NOT import this file directly from components — go through `src/api/index.ts`.

import type {
  Api,
  DiscoverQuery,
  GetMessagesQuery,
  LoginInput,
  RegisterInput,
  SendCoachMessageInput,
  SendMessageInput,
  Unsubscribe,
  UpdateProfileInput,
  UploadPhotoInput,
} from './Api';
import {
  ApiError,
  type AttachmentProfile,
  type AuthSession,
  type ChatEvent,
  type CoachReply,
  type ID,
  type LikeOutcome,
  type Match,
  type MatchCandidate,
  type Message,
  type Photo,
  type PrivacySettings,
  type Profile,
  type Questionnaire,
  type QuestionnaireResponse,
  type User,
} from './types';
import { buildCoachReply } from './coachReplies';
import { computeCompatibility } from './compatibility';

// ---------- helpers ----------

const DELAY_MS = 300;
const wait = <T>(value: T, ms = DELAY_MS): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

const nowIso = (): string => new Date().toISOString();
const newId = (): string => Math.random().toString(36).slice(2, 10);

// ---------- in-memory store ----------

type ChatListener = (event: ChatEvent) => void;

interface Store {
  currentUserId: ID | null;
  users: Map<ID, User>;
  passwords: Map<ID, string>;
  profiles: Map<ID, Profile>;
  privacy: Map<ID, PrivacySettings>;
  attachments: Map<ID, AttachmentProfile>;
  matches: Match[];
  messages: Map<ID, Message[]>; // by matchId
  passedCandidateIds: Set<ID>;
  likedCandidateIds: Set<ID>;
  // Per-match set of subscribers. Stand-in for what STOMP topics will do later.
  chatListeners: Map<ID, Set<ChatListener>>;
}

const seedPhotos = (seed: number): Photo[] => [
  { id: newId(), url: `https://i.pravatar.cc/600?img=${seed}`, order: 0 },
];

/**
 * Internal candidate record. Carries the candidate's *real* attachment
 * profile alongside their public profile. The `_attachment` field is the
 * server's data — it MUST NEVER be returned to the client. The `toPublic()`
 * mapper below is the only place that constructs a `MatchCandidate`, and
 * it is structured so that adding new private fields here cannot
 * accidentally leak them into the public DTO.
 */
interface SeedCandidate {
  candidateId: ID;
  displayName: string;
  age: number;
  city: string;
  bio: string;
  photos: Photo[];
  languages: MatchCandidate['languages'];
  relationshipGoal: MatchCandidate['relationshipGoal'];
  photosBlurred?: boolean;
  // ----- Server-private -----
  _attachment: AttachmentProfile;
}

// Spread of attachment profiles across the four prototypes so the demo
// shows the engine producing *different* compatibility outcomes depending
// on the current user's own profile. Numbers are illustrative; in a real
// system these come from each candidate's own questionnaire submission.
const seedCandidates: SeedCandidate[] = [
  {
    candidateId: 'cand-amaya',
    displayName: 'Amaya',
    age: 27,
    city: 'Colombo',
    bio: 'Architect. Loves long walks at Galle Face and slow Sunday mornings.',
    photos: seedPhotos(32),
    languages: ['EN', 'SI'],
    relationshipGoal: 'SERIOUS',
    _attachment: {
      // Securely attached.
      anxietyScore: 0.22,
      avoidanceScore: 0.18,
      style: 'SECURE',
      computedAt: nowIso(),
    },
  },
  {
    candidateId: 'cand-dilani',
    displayName: 'Dilani',
    age: 29,
    city: 'Kandy',
    bio: 'Pediatrician, runner, terrible at board games but trying.',
    photos: seedPhotos(45),
    languages: ['EN', 'SI', 'TA'],
    relationshipGoal: 'EXPLORING',
    _attachment: {
      // Anxious-leaning: wants reassurance, comfortable with closeness.
      anxietyScore: 0.72,
      avoidanceScore: 0.28,
      style: 'ANXIOUS',
      computedAt: nowIso(),
    },
  },
  {
    candidateId: 'cand-thilini',
    displayName: 'Thilini',
    age: 25,
    city: 'Galle',
    bio: 'Software engineer. Reader. Strong opinions about kottu.',
    photos: seedPhotos(48),
    languages: ['EN', 'SI'],
    relationshipGoal: 'EXPLORING',
    photosBlurred: true,
    _attachment: {
      // Avoidant-leaning: values independence, slower to open up.
      anxietyScore: 0.24,
      avoidanceScore: 0.71,
      style: 'AVOIDANT',
      computedAt: nowIso(),
    },
  },
  {
    candidateId: 'cand-priya',
    displayName: 'Priya',
    age: 28,
    city: 'Jaffna',
    bio: 'Documentary filmmaker. Three cats. Quiet evenings, loud opinions.',
    photos: seedPhotos(20),
    languages: ['EN', 'TA'],
    relationshipGoal: 'SERIOUS',
    _attachment: {
      // Fearful: wants closeness AND fears it.
      anxietyScore: 0.68,
      avoidanceScore: 0.66,
      style: 'FEARFUL',
      computedAt: nowIso(),
    },
  },
  {
    candidateId: 'cand-saman',
    displayName: 'Saman',
    age: 31,
    city: 'Negombo',
    bio: 'Civil engineer. Surfs at Arugam Bay when work allows. Honest to a fault.',
    photos: seedPhotos(15),
    languages: ['EN', 'SI'],
    relationshipGoal: 'EXPLORING',
    _attachment: {
      // Solidly secure — should rank near the top for most users.
      anxietyScore: 0.18,
      avoidanceScore: 0.24,
      style: 'SECURE',
      computedAt: nowIso(),
    },
  },
];

/**
 * Build the public-safe `MatchCandidate` DTO. This is the ONLY place that
 * crosses the privacy boundary. The candidate's `_attachment` is consumed
 * here to compute `compatibilityScore` / `compatibilityExplanation`, and is
 * deliberately never copied onto the returned object.
 *
 * If `me` is null (the current user hasn't completed the questionnaire),
 * we omit the compatibility fields entirely. The UI degrades gracefully.
 */
function toPublicCandidate(
  c: SeedCandidate,
  me: AttachmentProfile | null,
): MatchCandidate {
  const base: MatchCandidate = {
    candidateId: c.candidateId,
    displayName: c.displayName,
    age: c.age,
    city: c.city,
    bio: c.bio,
    photos: c.photos,
    languages: c.languages,
    relationshipGoal: c.relationshipGoal,
    photosBlurred: c.photosBlurred,
  };
  if (!me) return base;
  const { score, explanation } = computeCompatibility(me, c._attachment);
  return {
    ...base,
    compatibilityScore: score,
    compatibilityExplanation: explanation,
  };
}

const store: Store = {
  currentUserId: null,
  users: new Map(),
  passwords: new Map(),
  profiles: new Map(),
  privacy: new Map(),
  attachments: new Map(),
  matches: [],
  messages: new Map(),
  passedCandidateIds: new Set(),
  likedCandidateIds: new Set(),
  chatListeners: new Map(),
};

// ---------- chat pub/sub helpers ----------

// Tiny synchronous emitter. Real backend will replace this with a STOMP
// client; consumers (the chat hook) won't notice the difference.
const emitChatEvent = (matchId: ID, event: ChatEvent): void => {
  const listeners = store.chatListeners.get(matchId);
  if (!listeners) return;
  for (const fn of listeners) {
    // Defer to next tick so a listener can't observe partial state from a
    // mutation that's still in progress on the calling stack.
    setTimeout(() => fn(event), 0);
  }
};

// Stock replies for the simulated other user. Picked roughly contextually
// based on the most recent user message — kept warm and short.
const REPLY_BANK_GENERIC: string[] = [
  'That made me smile :)',
  'Mm, tell me more.',
  'Honestly, same.',
  'Where did you grow up?',
  'I love that. What got you into it?',
  'I think I’d like that too.',
  'What’s been keeping you busy this week?',
  'Haha, fair.',
  'Okay that’s a good one. What else?',
];
const REPLY_BANK_GREETING: string[] = [
  'Hey :) glad you said hi.',
  'Hi! How’s your day going?',
  'Hey there. What are you up to?',
];
const pickReply = (text: string): string => {
  const lower = text.toLowerCase();
  const isGreeting = /\b(hi|hello|hey|hii|ayubowan|vanakkam)\b/.test(lower);
  const bank = isGreeting ? REPLY_BANK_GREETING : REPLY_BANK_GENERIC;
  return bank[Math.floor(Math.random() * bank.length)]!;
};

// Schedule a fake reply from the other user some time after the user sends.
// In a real system this comes from the actual other client over WebSocket;
// here we synthesise it so the chat feels alive in the demo.
const scheduleSimulatedReply = (match: Match, userMessageText: string): void => {
  // ~70% of messages get a reply.
  if (Math.random() > 0.7) return;
  const delayMs = 1800 + Math.random() * 3000;
  setTimeout(() => {
    const text = pickReply(userMessageText);
    const reply: Message = {
      id: `msg-${newId()}`,
      matchId: match.id,
      senderId: match.otherUserId,
      text,
      sentAt: nowIso(),
    };
    const list = store.messages.get(match.id) ?? [];
    list.push(reply);
    store.messages.set(match.id, list);

    const m = store.matches.find((x) => x.id === match.id);
    if (m) {
      m.lastMessageAt = reply.sentAt;
      m.lastMessagePreview = reply.text;
    }
    emitChatEvent(match.id, { type: 'message', message: reply });
  }, delayMs);
};

// Pre-seed a demo user so reviewers can sign in without registering.
// Credentials: demo@kindred.lk / demo1234
const demoUserId = 'user-demo';
store.users.set(demoUserId, {
  id: demoUserId,
  email: 'demo@kindred.lk',
  displayName: 'Demo',
  onboardingComplete: false,
  createdAt: nowIso(),
});
store.passwords.set(demoUserId, 'demo1234');
// NOTE: no auto-signin. Users must go through login or register.

// Pre-seed one mutual match so the Matches screen has something to show after
// the demo user signs in. Picking Dilani — Amaya is reserved for the "new match"
// celebration when the user likes her on Discover.
const seededMatch: Match = {
  id: 'match-seeded-dilani',
  otherUserId: 'cand-dilani',
  otherDisplayName: 'Dilani',
  otherPhoto: seedCandidates.find((c) => c.candidateId === 'cand-dilani')?.photos[0],
  matchedAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString(),
  lastMessageAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
  lastMessagePreview: 'That was a lovely surprise — what made you swipe back?',
};
store.matches.push(seededMatch);
store.messages.set(seededMatch.id, [
  {
    id: 'msg-seed-1',
    matchId: seededMatch.id,
    senderId: 'cand-dilani',
    text: 'Hi! I’m glad we matched.',
    sentAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'msg-seed-2',
    matchId: seededMatch.id,
    senderId: 'cand-dilani',
    text: 'That was a lovely surprise — what made you swipe back?',
    sentAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
  },
]);

// ---------- auth helpers ----------

const requireAuth = (): User => {
  if (!store.currentUserId) throw new ApiError('UNAUTHORIZED', 'Not signed in');
  const u = store.users.get(store.currentUserId);
  if (!u) throw new ApiError('UNAUTHORIZED', 'Session invalid');
  return u;
};

const makeSession = (user: User): AuthSession => ({
  user,
  tokens: {
    accessToken: `mock-access-${user.id}`,
    refreshToken: `mock-refresh-${user.id}`,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  },
});

// ---------- questionnaire content ----------

const QUESTIONNAIRE: Questionnaire = {
  version: 'ecr-rs-1',
  scale: { min: 1, max: 7, minLabel: 'Strongly disagree', maxLabel: 'Strongly agree' },
  items: [
    { id: 'q1',  text: 'I find it easy to depend on a romantic partner.', subscale: 'AVOIDANCE', reverseScored: true },
    { id: 'q2',  text: 'I prefer not to show a partner how I feel deep down.', subscale: 'AVOIDANCE', reverseScored: false },
    { id: 'q3',  text: 'I often worry that my partner doesn’t really care for me.', subscale: 'ANXIETY', reverseScored: false },
    { id: 'q4',  text: 'I get uncomfortable when a partner wants to be very close.', subscale: 'AVOIDANCE', reverseScored: false },
    { id: 'q5',  text: 'I worry about being abandoned.', subscale: 'ANXIETY', reverseScored: false },
    { id: 'q6',  text: 'I feel comfortable sharing my private thoughts with a partner.', subscale: 'AVOIDANCE', reverseScored: true },
    { id: 'q7',  text: 'I rarely worry about a partner leaving me.', subscale: 'ANXIETY', reverseScored: true },
    { id: 'q8',  text: 'I find it difficult to trust a romantic partner completely.', subscale: 'AVOIDANCE', reverseScored: false },
    { id: 'q9',  text: 'I need a lot of reassurance that I am loved.', subscale: 'ANXIETY', reverseScored: false },
    { id: 'q10', text: 'I’m comfortable being on my own; I don’t need constant closeness.', subscale: 'AVOIDANCE', reverseScored: false },
    { id: 'q11', text: 'My feelings for a partner can shift quickly when I sense distance.', subscale: 'ANXIETY', reverseScored: false },
    { id: 'q12', text: 'I find it easy to be emotionally close to a partner.', subscale: 'AVOIDANCE', reverseScored: true },
  ],
};

// ---------- mock API ----------

export const mockApi: Api = {
  // ----- Auth -----
  async register(input: RegisterInput): Promise<AuthSession> {
    for (const u of store.users.values()) {
      if (u.email.toLowerCase() === input.email.toLowerCase()) {
        throw new ApiError('CONFLICT', 'Email already registered');
      }
    }
    const user: User = {
      id: `user-${newId()}`,
      email: input.email,
      displayName: input.displayName,
      onboardingComplete: false,
      createdAt: nowIso(),
    };
    store.users.set(user.id, user);
    store.passwords.set(user.id, input.password);
    store.currentUserId = user.id;
    return wait(makeSession(user));
  },

  async login(input: LoginInput): Promise<AuthSession> {
    const user = [...store.users.values()].find(
      (u) => u.email.toLowerCase() === input.email.toLowerCase(),
    );
    if (!user || store.passwords.get(user.id) !== input.password) {
      throw new ApiError('UNAUTHORIZED', 'Invalid email or password');
    }
    store.currentUserId = user.id;
    return wait(makeSession(user));
  },

  async refresh(refreshToken: string): Promise<AuthSession> {
    const userId = refreshToken.replace('mock-refresh-', '');
    const user = store.users.get(userId);
    if (!user) throw new ApiError('UNAUTHORIZED', 'Invalid refresh token');
    store.currentUserId = user.id;
    return wait(makeSession(user));
  },

  async logout(): Promise<void> {
    store.currentUserId = null;
    return wait(undefined);
  },

  async getMe(): Promise<User> {
    const user = requireAuth();
    return wait(user);
  },

  // ----- Questionnaire / attachment -----
  async getQuestionnaire(): Promise<Questionnaire> {
    return wait(QUESTIONNAIRE);
  },

  async submitResponses(responses: QuestionnaireResponse[]): Promise<AttachmentProfile> {
    const user = requireAuth();
    const { min, max } = QUESTIONNAIRE.scale;
    const range = max - min;

    let avoidanceSum = 0, avoidanceCount = 0;
    let anxietySum = 0, anxietyCount = 0;

    for (const r of responses) {
      const item = QUESTIONNAIRE.items.find((q) => q.id === r.itemId);
      if (!item) continue;
      const raw = item.reverseScored ? max - (r.value - min) : r.value;
      const normalized = (raw - min) / range; // 0..1
      if (item.subscale === 'AVOIDANCE') {
        avoidanceSum += normalized; avoidanceCount += 1;
      } else {
        anxietySum += normalized; anxietyCount += 1;
      }
    }

    const avoidanceScore = avoidanceCount ? avoidanceSum / avoidanceCount : 0;
    const anxietyScore = anxietyCount ? anxietySum / anxietyCount : 0;
    const style: AttachmentProfile['style'] =
      avoidanceScore < 0.5 && anxietyScore < 0.5 ? 'SECURE' :
      avoidanceScore < 0.5 && anxietyScore >= 0.5 ? 'ANXIOUS' :
      avoidanceScore >= 0.5 && anxietyScore < 0.5 ? 'AVOIDANT' :
      'FEARFUL';

    const profile: AttachmentProfile = {
      avoidanceScore,
      anxietyScore,
      style,
      computedAt: nowIso(),
    };
    store.attachments.set(user.id, profile);

    return wait(profile);
  },

  async getMyAttachment(): Promise<AttachmentProfile | null> {
    const user = requireAuth();
    return wait(store.attachments.get(user.id) ?? null);
  },

  // ----- Profile -----
  async getMyProfile(): Promise<Profile | null> {
    const user = requireAuth();
    return wait(store.profiles.get(user.id) ?? null);
  },

  async updateMyProfile(input: UpdateProfileInput): Promise<Profile> {
    const user = requireAuth();
    const existing = store.profiles.get(user.id);
    const updated: Profile = {
      userId: user.id,
      bio: input.bio ?? existing?.bio ?? '',
      birthYear: input.birthYear ?? existing?.birthYear ?? 1995,
      gender: input.gender ?? existing?.gender ?? 'OTHER',
      genderPreference: input.genderPreference ?? existing?.genderPreference ?? 'EVERYONE',
      city: input.city ?? existing?.city ?? '',
      languages: input.languages ?? existing?.languages ?? ['EN'],
      relationshipGoal: input.relationshipGoal ?? existing?.relationshipGoal ?? 'EXPLORING',
      photos: existing?.photos ?? [],
    };
    store.profiles.set(user.id, updated);

    // Onboarding completes once the user has finished their profile.
    // (Questionnaire alone is not enough — we also need a profile to match on.)
    const u = store.users.get(user.id);
    if (u && !u.onboardingComplete) {
      store.users.set(u.id, { ...u, onboardingComplete: true });
    }

    return wait(updated);
  },

  async getPrivacy(): Promise<PrivacySettings> {
    const user = requireAuth();
    const existing = store.privacy.get(user.id);
    if (existing) return wait(existing);
    const defaults: PrivacySettings = {
      photoVisibility: 'MATCHES_ONLY',
      discoverable: true,
      hideFromContacts: true,
    };
    store.privacy.set(user.id, defaults);
    return wait(defaults);
  },

  async updatePrivacy(input: Partial<PrivacySettings>): Promise<PrivacySettings> {
    const user = requireAuth();
    const current = store.privacy.get(user.id) ?? {
      photoVisibility: 'MATCHES_ONLY',
      discoverable: true,
      hideFromContacts: true,
    };
    const next: PrivacySettings = { ...current, ...input };
    store.privacy.set(user.id, next);
    return wait(next);
  },

  async uploadPhoto(input: UploadPhotoInput): Promise<Profile> {
    const user = requireAuth();
    const existing = store.profiles.get(user.id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Profile not created yet');
    const photo: Photo = {
      id: `photo-${newId()}`,
      url: input.dataUrl,
      order: existing.photos.length,
    };
    const updated = { ...existing, photos: [...existing.photos, photo] };
    store.profiles.set(user.id, updated);
    return wait(updated);
  },

  async deletePhoto(photoId: ID): Promise<Profile> {
    const user = requireAuth();
    const existing = store.profiles.get(user.id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Profile not created yet');
    const updated = {
      ...existing,
      photos: existing.photos.filter((p) => p.id !== photoId),
    };
    store.profiles.set(user.id, updated);
    return wait(updated);
  },

  // ----- Matching -----
  async getDiscover(query?: DiscoverQuery): Promise<MatchCandidate[]> {
    const user = requireAuth();
    // Discover is intentionally a small daily set — quality over quantity.
    // Cap defaults to 5; callers may pass a smaller limit but never larger.
    const DAILY_CAP = 5;
    const alreadyMatchedIds = new Set(store.matches.map((m) => m.otherUserId));
    const eligible = seedCandidates.filter(
      (c) =>
        !store.passedCandidateIds.has(c.candidateId) &&
        !store.likedCandidateIds.has(c.candidateId) &&
        !alreadyMatchedIds.has(c.candidateId),
    );

    // Compute compatibility against the *current user's* attachment profile.
    // If they haven't taken the questionnaire yet, we still return
    // candidates (in original order) but without scores — the UI shows a
    // "complete your questionnaire" hint instead of a percentage.
    const myAttachment = store.attachments.get(user.id) ?? null;
    const publicCandidates = eligible.map((c) => toPublicCandidate(c, myAttachment));

    if (myAttachment) {
      // Sort by computed score, descending. Ties keep stable order.
      publicCandidates.sort(
        (a, b) => (b.compatibilityScore ?? 0) - (a.compatibilityScore ?? 0),
      );
    }

    const limit = Math.min(query?.limit ?? DAILY_CAP, DAILY_CAP);
    return wait(publicCandidates.slice(0, limit));
  },

  async like(candidateId: ID): Promise<LikeOutcome> {
    requireAuth();
    store.likedCandidateIds.add(candidateId);
    // Mock: Amaya always likes back so the demo flow always shows a celebration.
    // Other candidates: deterministic-ish coin flip on the id length.
    const matched =
      candidateId === 'cand-amaya' ? true : candidateId.length % 2 === 0;
    if (!matched) return wait({ matched: false } as LikeOutcome);

    const cand = seedCandidates.find((c) => c.candidateId === candidateId);
    const match: Match = {
      id: `match-${newId()}`,
      otherUserId: candidateId,
      otherDisplayName: cand?.displayName ?? 'New match',
      otherPhoto: cand?.photos[0],
      matchedAt: nowIso(),
    };
    store.matches.push(match);
    return wait({ matched: true, match });
  },

  async pass(candidateId: ID): Promise<void> {
    requireAuth();
    store.passedCandidateIds.add(candidateId);
    return wait(undefined);
  },

  async getMatches(): Promise<Match[]> {
    requireAuth();
    return wait([...store.matches]);
  },

  // ----- Chat -----
  async getMessages(matchId: ID, query?: GetMessagesQuery): Promise<Message[]> {
    requireAuth();
    let list = store.messages.get(matchId) ?? [];
    if (query?.before) {
      const cutoff = new Date(query.before).getTime();
      list = list.filter((m) => new Date(m.sentAt).getTime() < cutoff);
    }
    if (query?.limit && list.length > query.limit) {
      list = list.slice(list.length - query.limit);
    }
    return wait(list);
  },

  async sendMessage(input: SendMessageInput): Promise<Message> {
    const user = requireAuth();
    const msg: Message = {
      id: `msg-${newId()}`,
      matchId: input.matchId,
      senderId: user.id,
      text: input.text,
      sentAt: nowIso(),
    };
    const list = store.messages.get(input.matchId) ?? [];
    list.push(msg);
    store.messages.set(input.matchId, list);

    // Reflect in match preview.
    const match = store.matches.find((m) => m.id === input.matchId);
    if (match) {
      match.lastMessageAt = msg.sentAt;
      match.lastMessagePreview = msg.text;

      // Simulate the other person reading our message a moment later, then
      // (sometimes) replying. A real backend would emit these events when
      // the other client actually does the reading / sending.
      setTimeout(() => {
        const stored = store.messages.get(match.id)?.find((m) => m.id === msg.id);
        if (stored && !stored.readAt) {
          stored.readAt = nowIso();
          emitChatEvent(match.id, {
            type: 'read',
            matchId: match.id,
            readerId: match.otherUserId,
            upToMessageId: msg.id,
            readAt: stored.readAt,
          });
        }
      }, 900);

      scheduleSimulatedReply(match, input.text);
    }
    return wait(msg);
  },

  async markRead(matchId: ID): Promise<void> {
    const user = requireAuth();
    const list = store.messages.get(matchId) ?? [];
    const readAt = nowIso();
    let lastReadId: ID | null = null;
    for (const m of list) {
      if (m.senderId !== user.id && !m.readAt) {
        m.readAt = readAt;
        lastReadId = m.id;
      }
    }
    // In a real system this triggers a `read` event on the *other* user's
    // subscription. Within our single-tab mock there's no other client to
    // notify, so we don't emit. The shape is preserved on the wire side.
    void lastReadId;
    return wait(undefined, 50);
  },

  subscribeToMatch(matchId: ID, listener: (event: ChatEvent) => void): Unsubscribe {
    requireAuth();
    let listeners = store.chatListeners.get(matchId);
    if (!listeners) {
      listeners = new Set();
      store.chatListeners.set(matchId, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners?.delete(listener);
      if (listeners && listeners.size === 0) {
        store.chatListeners.delete(matchId);
      }
    };
  },

  // ----- Coach -----
  async sendCoachMessage(input: SendCoachMessageInput): Promise<CoachReply> {
    const user = requireAuth();
    const attachment = store.attachments.get(user.id) ?? null;
    const reply = buildCoachReply(input.text, input.context, attachment);
    // Slightly longer "thinking" delay so the UI feels like a real model call.
    const thinkingMs = 900 + Math.random() * 800;
    return wait(reply, thinkingMs);
  },
};
