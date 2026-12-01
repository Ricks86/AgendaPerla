import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AvailabilityPreference,
  CalendarEvent,
  EventCategory,
  EventParticipant,
  EventPollOption,
  EventPollVote,
  EventStatus,
  EventVisibility,
  GroupMember,
  PollVoteType,
  PreferenceLevel,
  RsvpStatus,
  ScheduleAccessLevel,
  SchedulePermission,
  SharedScheduleBlock,
} from "@/types";
import { stripSeconds } from "@/utils/timeUtils";

interface DbEventRow {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  location: string;
  category: EventCategory;
  visibility: EventVisibility;
  event_date: string | null;
  start_time: string;
  end_time: string | null;
  status: EventStatus;
  reminder_minutes_before: number | null;
  created_at: string;
}

interface DbParticipantRow {
  id: string;
  event_id: string;
  user_id: string;
  rsvp_status: RsvpStatus;
  note: string | null;
}

interface DbPermissionRow {
  id: string;
  owner_id: string;
  viewer_id: string | null;
  access_level: ScheduleAccessLevel;
}

interface RpcScheduleRow {
  day_of_week: number;
  start_time: string;
  end_time: string;
  label: string;
  room: string;
  color: string;
  access_level: ScheduleAccessLevel;
}

export async function fetchGroupMembers(
  supabase: SupabaseClient
): Promise<GroupMember[]> {
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, email, avatar_url")
    .order("display_name", { ascending: true });
  return (data as GroupMember[]) ?? [];
}

export async function fetchVisibleEvents(
  supabase: SupabaseClient
): Promise<CalendarEvent[]> {
  const [eventsRes, participantsRes, members, pollOptsRes, pollVotesRes] =
    await Promise.all([
      supabase
        .from("events")
        .select("*")
        .neq("status", "cancelled")
        .order("event_date", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase.from("event_participants").select("*"),
      fetchGroupMembers(supabase),
      supabase
        .from("event_poll_options")
        .select("*")
        .order("proposed_date", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase.from("event_poll_votes").select("*"),
    ]);

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const participantsByEvent = new Map<string, EventParticipant[]>();

  for (const p of (participantsRes.data as DbParticipantRow[]) ?? []) {
    const list = participantsByEvent.get(p.event_id) ?? [];
    list.push({
      id: p.id,
      eventId: p.event_id,
      userId: p.user_id,
      rsvpStatus: p.rsvp_status,
      note: p.note,
      profile: memberMap.get(p.user_id),
    });
    participantsByEvent.set(p.event_id, list);
  }

  const votesByOption = new Map<string, EventPollVote[]>();
  for (const v of (pollVotesRes.data as {
    id: string;
    option_id: string;
    user_id: string;
    vote: PollVoteType;
    note: string | null;
  }[]) ?? []) {
    const list = votesByOption.get(v.option_id) ?? [];
    list.push({
      id: v.id,
      optionId: v.option_id,
      userId: v.user_id,
      vote: v.vote,
      note: v.note,
      profile: memberMap.get(v.user_id),
    });
    votesByOption.set(v.option_id, list);
  }

  const optionsByEvent = new Map<string, EventPollOption[]>();
  for (const opt of (pollOptsRes.data as {
    id: string;
    event_id: string;
    proposed_date: string;
    start_time: string;
    end_time: string | null;
  }[]) ?? []) {
    const list = optionsByEvent.get(opt.event_id) ?? [];
    list.push({
      id: opt.id,
      eventId: opt.event_id,
      proposedDate: opt.proposed_date,
      startTime: stripSeconds(opt.start_time),
      endTime: opt.end_time ? stripSeconds(opt.end_time) : null,
      votes: votesByOption.get(opt.id) ?? [],
    });
    optionsByEvent.set(opt.event_id, list);
  }

  return ((eventsRes.data as DbEventRow[]) ?? []).map((ev) => ({
    id: ev.id,
    creatorId: ev.creator_id,
    title: ev.title,
    description: ev.description ?? "",
    location: ev.location ?? "",
    category: ev.category,
    visibility: ev.visibility,
    eventDate: ev.event_date,
    startTime: stripSeconds(ev.start_time),
    endTime: ev.end_time ? stripSeconds(ev.end_time) : null,
    status: ev.status,
    reminderMinutesBefore: ev.reminder_minutes_before,
    createdAt: ev.created_at,
    participants: participantsByEvent.get(ev.id) ?? [],
    pollOptions: optionsByEvent.get(ev.id) ?? [],
  }));
}

export interface SaveEventInput {
  title: string;
  description: string;
  location: string;
  category: EventCategory;
  visibility: EventVisibility;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  reminderMinutesBefore: number | null;
  invitedUserIds: string[];
}

export async function saveEventWithParticipants(
  supabase: SupabaseClient,
  userId: string,
  input: SaveEventInput,
  editingEventId?: string
): Promise<void> {
  let eventId = editingEventId;

  const payload = {
    creator_id: userId,
    title: input.title,
    description: input.description,
    location: input.location,
    category: input.category,
    visibility: input.visibility,
    event_date: input.eventDate,
    start_time: input.startTime,
    end_time: input.endTime,
    status: "confirmed" as const,
    reminder_minutes_before: input.reminderMinutesBefore,
  };

  if (editingEventId) {
    const { error } = await supabase
      .from("events")
      .update(payload)
      .eq("id", editingEventId)
      .eq("creator_id", userId);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase
      .from("events")
      .insert(payload)
      .select("id")
      .single();
    if (error || !data) {
      throw new Error(error?.message ?? "No se pudo crear el evento.");
    }
    eventId = data.id;
  }

  if (!eventId) return;

  if (input.visibility === "shared") {
    const targetIds = Array.from(
      new Set(input.invitedUserIds.filter((id) => id !== userId))
    );
    await supabase
      .from("event_participants")
      .delete()
      .eq("event_id", eventId);

    if (targetIds.length > 0) {
      const { error: partErr } = await supabase
        .from("event_participants")
        .insert(
          targetIds.map((uid) => ({
            event_id: eventId!,
            user_id: uid,
            rsvp_status: "pending",
          }))
        );
      if (partErr) throw new Error(partErr.message);
    }
  } else if (editingEventId) {
    // Si cambió de shared a private, limpiar participantes
    if (input.visibility === "private") {
      await supabase
        .from("event_participants")
        .delete()
        .eq("event_id", eventId);
    }
  }

  if (!editingEventId && input.visibility !== "private") {
    void triggerEventNotification(eventId, "invite");
  }
}

async function triggerEventNotification(
  eventId: string,
  type: "invite" | "poll_created" | "poll_confirmed"
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, type }),
    });
  } catch {
    // No bloquear el flujo principal si falla el envío de correo
  }
}

export async function updateMyRsvp(
  supabase: SupabaseClient,
  eventId: string,
  userId: string,
  rsvpStatus: RsvpStatus,
  note?: string | null
): Promise<void> {
  const { data: existing } = await supabase
    .from("event_participants")
    .select("id")
    .eq("event_id", eventId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("event_participants")
      .update({ rsvp_status: rsvpStatus, note: note ?? null })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("event_participants").insert({
      event_id: eventId,
      user_id: userId,
      rsvp_status: rsvpStatus,
      note: note ?? null,
    });
    if (error) throw new Error(error.message);
  }
}

export async function fetchMySchedulePermissions(
  supabase: SupabaseClient,
  userId: string
): Promise<SchedulePermission[]> {
  const { data } = await supabase
    .from("schedule_permissions")
    .select("id, owner_id, viewer_id, access_level")
    .eq("owner_id", userId);

  return ((data as DbPermissionRow[]) ?? []).map((row) => ({
    id: row.id,
    ownerId: row.owner_id,
    viewerId: row.viewer_id,
    accessLevel: row.access_level,
  }));
}

export async function fetchFriendsWhoSharedSchedule(
  supabase: SupabaseClient,
  currentUserId: string
): Promise<{ member: GroupMember; accessLevel: ScheduleAccessLevel }[]> {
  const [members, permsRes] = await Promise.all([
    fetchGroupMembers(supabase),
    supabase
      .from("schedule_permissions")
      .select("owner_id, viewer_id, access_level")
      .neq("owner_id", currentUserId),
  ]);

  const perms = (permsRes.data as DbPermissionRow[]) ?? [];
  const result: { member: GroupMember; accessLevel: ScheduleAccessLevel }[] =
    [];

  for (const member of members) {
    if (member.id === currentUserId) continue;
    const ownerPerms = perms.filter((p) => p.owner_id === member.id);
    const specific = ownerPerms.find((p) => p.viewer_id === currentUserId);
    const groupWide = ownerPerms.find((p) => p.viewer_id === null);
    const effective = specific ?? groupWide;
    if (effective) {
      result.push({ member, accessLevel: effective.access_level });
    }
  }

  return result;
}

export async function fetchSharedScheduleViaRpc(
  supabase: SupabaseClient,
  targetUserId: string
): Promise<SharedScheduleBlock[]> {
  const { data, error } = await supabase.rpc("get_shared_schedule", {
    target_user_id: targetUserId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return ((data as RpcScheduleRow[]) ?? []).map((row) => ({
    dayOfWeek: row.day_of_week,
    startTime: stripSeconds(row.start_time),
    endTime: stripSeconds(row.end_time),
    label: row.label,
    room: row.room ?? "",
    color: row.color ?? "#64748B",
    accessLevel: row.access_level,
  }));
}

export interface SavePollEventInput {
  title: string;
  description: string;
  location: string;
  category: EventCategory;
  visibility: EventVisibility;
  reminderMinutesBefore: number | null;
  invitedUserIds: string[];
  options: { proposedDate: string; startTime: string; endTime: string | null }[];
}

export async function createPollEvent(
  supabase: SupabaseClient,
  userId: string,
  input: SavePollEventInput
): Promise<void> {
  const firstOpt = input.options[0];
  const { data: evRow, error: evErr } = await supabase
    .from("events")
    .insert({
      creator_id: userId,
      title: input.title,
      description: input.description,
      location: input.location,
      category: input.category,
      visibility: input.visibility,
      event_date: null,
      start_time: firstOpt?.startTime ?? "18:00",
      end_time: firstOpt?.endTime ?? null,
      status: "draft_poll",
      reminder_minutes_before: input.reminderMinutesBefore,
    })
    .select("id")
    .single();

  if (evErr || !evRow) {
    throw new Error(evErr?.message ?? "No se pudo crear la votación.");
  }

  const eventId = evRow.id as string;

  const { error: optErr } = await supabase.from("event_poll_options").insert(
    input.options.map((o) => ({
      event_id: eventId,
      proposed_date: o.proposedDate,
      start_time: o.startTime,
      end_time: o.endTime,
    }))
  );

  if (optErr) {
    await supabase.from("events").delete().eq("id", eventId);
    throw new Error(optErr.message);
  }

  if (input.visibility === "shared") {
    const targetIds = Array.from(
      new Set(input.invitedUserIds.filter((id) => id !== userId))
    );
    if (targetIds.length > 0) {
      await supabase.from("event_participants").insert(
        targetIds.map((uid) => ({
          event_id: eventId,
          user_id: uid,
          rsvp_status: "pending",
        }))
      );
    }
  }

  if (input.visibility !== "private") {
    void triggerEventNotification(eventId, "poll_created");
  }
}

export async function castPollVote(
  supabase: SupabaseClient,
  optionId: string,
  userId: string,
  vote: PollVoteType,
  note?: string | null
): Promise<void> {
  const { error } = await supabase.from("event_poll_votes").upsert(
    {
      option_id: optionId,
      user_id: userId,
      vote,
      note: note?.trim() ? note.trim() : null,
    },
    { onConflict: "option_id,user_id" }
  );
  if (error) throw new Error(error.message);
}

export async function confirmPollWinner(
  supabase: SupabaseClient,
  eventId: string,
  creatorId: string,
  winningOption: EventPollOption
): Promise<void> {
  const { error: updErr } = await supabase
    .from("events")
    .update({
      event_date: winningOption.proposedDate,
      start_time: winningOption.startTime,
      end_time: winningOption.endTime,
      status: "confirmed",
    })
    .eq("id", eventId)
    .eq("creator_id", creatorId);

  if (updErr) throw new Error(updErr.message);

  // Sincronizar participantes según sus votos en la opción ganadora
  for (const v of winningOption.votes) {
    const mappedStatus: RsvpStatus =
      v.vote === "yes"
        ? "attending"
        : v.vote === "reschedule"
          ? "reschedule"
          : "not_attending";

    const { data: existing } = await supabase
      .from("event_participants")
      .select("id")
      .eq("event_id", eventId)
      .eq("user_id", v.userId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("event_participants")
        .update({ rsvp_status: mappedStatus, note: v.note })
        .eq("id", existing.id);
    } else {
      await supabase.from("event_participants").insert({
        event_id: eventId,
        user_id: v.userId,
        rsvp_status: mappedStatus,
        note: v.note,
      });
    }
  }

  void triggerEventNotification(eventId, "poll_confirmed");
}

export async function fetchMyAvailabilityPreferences(
  supabase: SupabaseClient,
  userId: string
): Promise<AvailabilityPreference[]> {
  const { data } = await supabase
    .from("availability_preferences")
    .select("*")
    .eq("user_id", userId)
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true });

  return ((data as {
    id: string;
    user_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    preference_level: PreferenceLevel;
  }[]) ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    dayOfWeek: row.day_of_week,
    startTime: stripSeconds(row.start_time),
    endTime: stripSeconds(row.end_time),
    preferenceLevel: row.preference_level,
  }));
}
