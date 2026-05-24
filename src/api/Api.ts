// The single Api interface every screen depends on.
// Mock and real implementations both satisfy this contract.
//
// Rules:
// - Components must import `api` from `src/api`, never call fetch directly.
// - Methods returning user-facing data must be Promise-based to mirror the network.
// - Privacy invariants (e.g. no raw attachment scores of others) live here in the *types*
//   of return values, not in component code.

import type {
  AttachmentProfile,
  AuthSession,
  ChatEvent,
  CoachContext,
  CoachReply,
  ID,
  ISODateString,
  LikeOutcome,
  Match,
  MatchCandidate,
  Message,
  PrivacySettings,
  Profile,
  Questionnaire,
  QuestionnaireResponse,
  User,
} from './types';

/** Returned by subscribe-style methods. Call to tear down the subscription. */
export type Unsubscribe = () => void;

export interface GetMessagesQuery {
  /** ISO timestamp; return messages strictly older than this (for pagination). */
  before?: ISODateString;
  /** Defaults to a server-chosen page size. */
  limit?: number;
}

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  bio?: string;
  birthYear?: number;
  gender?: Profile['gender'];
  genderPreference?: Profile['genderPreference'];
  city?: string;
  languages?: Profile['languages'];
  relationshipGoal?: Profile['relationshipGoal'];
}

export interface UploadPhotoInput {
  // For the mock we accept a data URL or remote URL. The real impl will accept a File.
  dataUrl: string;
}

export interface DiscoverQuery {
  limit?: number;
}

export interface SendMessageInput {
  matchId: ID;
  text: string;
}

export interface SendCoachMessageInput {
  text: string;
  // Optional thread id so the coach can keep context across turns.
  threadId?: ID;
  // Optional structured context (e.g. a conversation snippet the user wants
  // advice on). The shape is a union — see `CoachContext` in `types.ts`.
  // A real LLM backend will receive this and include it in its prompt.
  context?: CoachContext;
}

export interface Api {
  // ----- Auth -----
  register(input: RegisterInput): Promise<AuthSession>;
  login(input: LoginInput): Promise<AuthSession>;
  refresh(refreshToken: string): Promise<AuthSession>;
  logout(): Promise<void>;
  getMe(): Promise<User>;

  // ----- Questionnaire / attachment -----
  getQuestionnaire(): Promise<Questionnaire>;
  submitResponses(responses: QuestionnaireResponse[]): Promise<AttachmentProfile>;
  getMyAttachment(): Promise<AttachmentProfile | null>;

  // ----- Profile -----
  getMyProfile(): Promise<Profile | null>;
  updateMyProfile(input: UpdateProfileInput): Promise<Profile>;
  getPrivacy(): Promise<PrivacySettings>;
  updatePrivacy(input: Partial<PrivacySettings>): Promise<PrivacySettings>;
  uploadPhoto(input: UploadPhotoInput): Promise<Profile>;
  deletePhoto(photoId: ID): Promise<Profile>;

  // ----- Matching -----
  getDiscover(query?: DiscoverQuery): Promise<MatchCandidate[]>;
  like(candidateId: ID): Promise<LikeOutcome>;
  pass(candidateId: ID): Promise<void>;
  getMatches(): Promise<Match[]>;

  // ----- Chat -----
  /**
   * Load message history for a match. Returns messages oldest-first.
   * Pagination is opt-in via `query.before` so a real backend can serve a
   * cursor-paginated history endpoint without changing this signature.
   */
  getMessages(matchId: ID, query?: GetMessagesQuery): Promise<Message[]>;
  /**
   * Send a message and resolve with the persisted server-side `Message`
   * (including its server-assigned id and timestamps). Maps onto either
   * a REST POST or a STOMP `SEND` to `/app/chat/{matchId}` later.
   */
  sendMessage(input: SendMessageInput): Promise<Message>;
  /**
   * Mark every message from the other user(s) in this match as read by the
   * current user, up to the most recent. Maps onto a STOMP `SEND` to
   * `/app/chat/{matchId}/read` later. The other user(s) will then receive
   * a `read` event over their subscription.
   */
  markRead(matchId: ID): Promise<void>;
  /**
   * Subscribe to real-time events for a single match. Returns an
   * `Unsubscribe` to tear the subscription down. Maps onto a STOMP
   * `subscribe('/topic/match/{id}')` later.
   *
   * The chat UI talks to this method only — swapping the mock for a
   * STOMP-backed implementation requires no component changes.
   */
  subscribeToMatch(matchId: ID, listener: (event: ChatEvent) => void): Unsubscribe;

  // ----- Coach -----
  sendCoachMessage(input: SendCoachMessageInput): Promise<CoachReply>;
}
