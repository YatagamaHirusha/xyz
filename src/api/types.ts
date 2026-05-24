// Core domain types for the Kindred app.
// These types are the contract between the UI and the API layer.
// The mock API and (later) the real API both implement them.

// ---------- Shared primitives ----------

export type ID = string;
export type ISODateString = string;

export type Gender = 'MALE' | 'FEMALE' | 'NONBINARY' | 'OTHER';
export type GenderPreference = 'MEN' | 'WOMEN' | 'EVERYONE';

export type RelationshipGoal =
  | 'SERIOUS'    // a serious long-term relationship
  | 'MARRIAGE'   // looking specifically toward marriage
  | 'EXPLORING'; // open and getting to know what they want

export type Language = 'SI' | 'TA' | 'EN'; // Sinhala, Tamil, English

// ---------- Auth & user ----------

export interface User {
  id: ID;
  email: string;
  displayName: string;
  onboardingComplete: boolean;
  createdAt: ISODateString;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: ISODateString;
}

export interface AuthSession {
  user: User;
  tokens: AuthTokens;
}

// ---------- Attachment / questionnaire (ECR-RS based) ----------

export type AttachmentStyle = 'SECURE' | 'ANXIOUS' | 'AVOIDANT' | 'FEARFUL';

// ECR-RS has two subscales: avoidance and anxiety.
export type AttachmentSubscale = 'AVOIDANCE' | 'ANXIETY';

export interface AttachmentProfile {
  // Scores are normalized 0..1 for UI ease.
  // These belong to the *current user only* — never exposed for others.
  avoidanceScore: number;
  anxietyScore: number;
  style: AttachmentStyle;
  computedAt: ISODateString;
}

export interface QuestionnaireItem {
  id: ID;
  text: string;
  subscale: AttachmentSubscale;
  reverseScored: boolean;
}

export interface Questionnaire {
  version: string;
  items: QuestionnaireItem[];
  // Likert scale meta the UI uses to render answers.
  scale: {
    min: number;        // e.g. 1
    max: number;        // e.g. 7
    minLabel: string;   // e.g. "Strongly disagree"
    maxLabel: string;   // e.g. "Strongly agree"
  };
}

export interface QuestionnaireResponse {
  itemId: ID;
  value: number; // raw Likert response in [scale.min, scale.max]
}

// ---------- Profile ----------

export interface Photo {
  id: ID;
  url: string;
  // Soft order so user can rearrange later. Lower = earlier.
  order: number;
}

export interface Profile {
  userId: ID;
  bio: string;
  birthYear: number;
  gender: Gender;
  genderPreference: GenderPreference;
  city: string;
  languages: Language[];
  relationshipGoal: RelationshipGoal;
  photos: Photo[];
}

// ---------- Privacy ----------

export type PhotoVisibility =
  | 'PUBLIC'        // visible in match candidates
  | 'MATCHES_ONLY'  // visible only after a mutual match
  | 'BLURRED';      // visible blurred until user reveals

export interface PrivacySettings {
  photoVisibility: PhotoVisibility;
  discoverable: boolean;       // appear in others' Discover at all
  hideFromContacts: boolean;   // hide from people in user's phone contacts
}

// ---------- Matching ----------

// What the *current user* sees about a potential match.
// Deliberately limited: no raw scores, no contact info.
export interface MatchCandidate {
  candidateId: ID;
  displayName: string;
  age: number;
  city: string;
  bio: string;
  photos: Photo[]; // already filtered by candidate's PhotoVisibility
  languages: Language[];
  relationshipGoal: RelationshipGoal;

  // 0..1 computed compatibility. Plain number used for ordering only.
  // Optional: absent when the current user hasn't completed the questionnaire
  // yet (we can't compute compatibility against an unknown profile). The UI
  // shows a "complete your questionnaire" hint in that case.
  compatibilityScore?: number;
  // Plain-language explanation. NEVER expose raw attachment scores of the
  // other user. Optional alongside `compatibilityScore`.
  compatibilityExplanation?: string;
  // True when this candidate's privacy setting wants their photos blurred until a
  // mutual match. The server has already done any masking it needs to — the UI
  // just applies a visual blur on top.
  photosBlurred?: boolean;
}

export type LikeOutcome =
  | { matched: false }
  | { matched: true; match: Match };

export interface Match {
  id: ID;
  otherUserId: ID;
  otherDisplayName: string;
  otherPhoto?: Photo;
  matchedAt: ISODateString;
  lastMessageAt?: ISODateString;
  lastMessagePreview?: string;
}

// ---------- Chat ----------

export interface Message {
  id: ID;
  matchId: ID;
  senderId: ID;
  text: string;
  sentAt: ISODateString;
  readAt?: ISODateString;
}

/**
 * Discriminated union of every event the chat transport may push to a
 * subscribed client. Designed to map 1:1 onto a STOMP topic (e.g. `/topic/match/{id}`)
 * once we wire a real WebSocket: the mock emits these synthetically; the real
 * backend will emit them over the wire. The chat UI consumes them through the
 * same `subscribeToMatch` Api method.
 */
export type ChatEvent =
  | { type: 'message'; message: Message }
  | {
      type: 'read';
      matchId: ID;
      // The user who has now read up to (and including) `upToMessageId`.
      readerId: ID;
      upToMessageId: ID;
      readAt: ISODateString;
    };

// ---------- Coach (AI relationship coach) ----------

export type CoachRole = 'USER' | 'COACH';

export interface CoachMessage {
  id: ID;
  role: CoachRole;
  text: string;
  sentAt: ISODateString;
}

export interface CoachReply {
  message: CoachMessage; // the coach's reply
  // Optional follow-up prompts the UI can show as quick replies.
  suggestedFollowUps?: string[];
}

/**
 * Optional structured context the user can attach to a coach question.
 * Discriminated union so it can grow (e.g. attach a candidate's profile, a
 * specific match, etc.) without breaking existing callers.
 */
export type CoachContext =
  | {
      type: 'conversation_snippet';
      // The text the user wants advice on (e.g. a few messages they pasted).
      snippet: string;
      // Optional reference to which match the snippet came from.
      matchId?: ID;
    };

// ---------- API errors ----------

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'UNKNOWN';

export class ApiError extends Error {
  constructor(public code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}
