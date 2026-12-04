export type ThemeId =
  | "pastel-green"
  | "pastel-yellow"
  | "pastel-pink"
  | "pastel-blue"
  | "cyberpunk"
  | "steampunk"
  | "tech-matrix"
  | "midnight-obsidian"
  | "minimalist-paper"
  | "sunset-synthwave"
  | "nordic-frost"
  | "matcha-zen"
  | "crimson-velvet"
  | "oceanic-abyss"
  | "solar-amber";

export type UserRole = "admin" | "member";

export interface Profile {
  id: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
  role: UserRole;
  theme_preference: ThemeId;
  is_dark_mode: boolean;
  pin_enabled: boolean;
  pin_hash: string | null;
  email_notifications: boolean;
  created_at: string;
  updated_at?: string;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  category: "pastel" | "aesthetic";
  description: string;
  supportsLightDark: boolean;
  defaultDark: boolean;
  preview: {
    canvas: string;
    surface: string;
    accent: string;
    secondary: string;
    text: string;
  };
}

export interface CourseSession {
  id: string;
  courseId?: string;
  dayOfWeek: number; // 1 = Lunes ... 7 = Domingo
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  room: string;
}

export interface Course {
  id: string;
  userId?: string;
  name: string;
  color: string;
  professor: string;
  details: string;
  sessions: CourseSession[];
  isFinished: boolean;
  hasSubstitutive: boolean;
  substitutiveGrade: number | null;
  hasExam: boolean;
  examWeight: number;
  examGrade: number | null;
}

export interface Evaluation {
  id: string;
  userId?: string;
  courseId: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  time: string; // "HH:mm"
  notes: string;
  weight: number; // 1..100
  grade: number | null; // 1.0..7.0
}

export type EventCategory = "reminder" | "hangout" | "date" | "personal";
export type EventVisibility = "private" | "shared" | "group";
export type EventStatus = "draft_poll" | "confirmed" | "cancelled";
export type RsvpStatus = "pending" | "attending" | "not_attending" | "reschedule";

export interface GroupMember {
  id: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
}

export interface EventParticipant {
  id: string;
  eventId: string;
  userId: string;
  rsvpStatus: RsvpStatus;
  note: string | null;
  profile?: GroupMember;
}

export interface CalendarEvent {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  location: string;
  category: EventCategory;
  visibility: EventVisibility;
  eventDate: string | null; // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  endTime: string | null; // "HH:mm"
  status: EventStatus;
  reminderMinutesBefore: number | null;
  createdAt: string;
  participants: EventParticipant[];
  pollOptions?: EventPollOption[];
}

export type PreferenceLevel = "preferred" | "possible";

export interface AvailabilityPreference {
  id: string;
  userId: string;
  dayOfWeek: number; // 1..7
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  preferenceLevel: PreferenceLevel;
}

export type PollVoteType = "yes" | "no" | "reschedule";

export interface EventPollVote {
  id: string;
  optionId: string;
  userId: string;
  vote: PollVoteType;
  note: string | null;
  profile?: GroupMember;
}

export interface EventPollOption {
  id: string;
  eventId: string;
  proposedDate: string; // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  endTime: string | null; // "HH:mm"
  votes: EventPollVote[];
}

export interface AvailabilityCrossSlot {
  dayOfWeek: number; // 1..7
  dateStr: string; // "YYYY-MM-DD"
  hour: number; // 8..22
  startTime: string; // "HH:00"
  endTime: string; // "HH:00"
  availableCount: number;
  preferredCount: number;
  possibleCount: number;
  busyCount: number;
  totalSelected: number;
}

export interface AvailabilityRecommendation {
  id: string;
  dayOfWeek: number;
  dayName: string;
  dateStr: string;
  startTime: string;
  endTime: string;
  availableCount: number;
  preferredCount: number;
  totalSelected: number;
  score: number;
}

export interface AvailabilityCrossResult {
  weekStart: string;
  totalSelected: number;
  slots: AvailabilityCrossSlot[];
  recommendations: AvailabilityRecommendation[];
}

export type AiParsedAction =
  | "create_event"
  | "create_reminder"
  | "create_poll"
  | "out_of_scope";

export interface AiParsedPollOption {
  proposedDate: string;
  startTime: string;
  endTime: string | null;
}

export interface AiParsedPayload {
  action: AiParsedAction;
  reason?: string;
  title: string;
  category: EventCategory;
  visibility: EventVisibility;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  location: string;
  description: string;
  reminderMinutesBefore: number | null;
  invitedUserIds: string[];
  pollOptions: AiParsedPollOption[];
}

export type ScheduleAccessLevel = "busy_only" | "full_detail";

export interface SchedulePermission {
  id: string;
  ownerId: string;
  viewerId: string | null; // null = todo el grupo
  accessLevel: ScheduleAccessLevel;
}

export interface SharedScheduleBlock {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  label: string;
  room: string;
  color: string;
  accessLevel: ScheduleAccessLevel;
}
