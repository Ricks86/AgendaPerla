import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  computeGroupAvailabilityMatrix,
  mergeBusyIntervals,
  parseTimeMinutes,
  type Interval,
  type UserPrefInterval,
} from "@/utils/availabilityUtils";
import { getDayOfWeekFromDate } from "@/utils/timeUtils";
import type { PreferenceLevel } from "@/types";

interface CrossRequestBody {
  participantIds?: string[];
  weekStart?: string;
}

function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export async function POST(request: Request) {
  let body: CrossRequestBody;
  try {
    body = (await request.json()) as CrossRequestBody;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const participantIds = Array.from(
      new Set(
        (body.participantIds ?? []).filter(
          (id): id is string => typeof id === "string" && id.trim().length > 0
        )
      )
    );
    const weekStart = body.weekStart?.trim() ?? "";

    if (participantIds.length === 0 || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
      return NextResponse.json(
        { error: "Selecciona al menos un miembro y una fecha weekStart válida." },
        { status: 400 }
      );
    }

    const weekEnd = addDaysIso(weekStart, 6);
    const admin = createAdminClient();

    // Leer permisos de horario, sesiones de cursos activos, eventos confirmados de la semana y preferencias
    const [permsRes, coursesRes, sessionsRes, eventsRes, participantsRes, prefsRes] =
      await Promise.all([
        admin
          .from("schedule_permissions")
          .select("owner_id, viewer_id, access_level")
          .in("owner_id", participantIds),
        admin
          .from("courses")
          .select("id, user_id, is_finished")
          .in("user_id", participantIds)
          .eq("is_finished", false),
        admin
          .from("course_sessions")
          .select("course_id, user_id, day_of_week, start_time, end_time")
          .in("user_id", participantIds),
        admin
          .from("events")
          .select("id, creator_id, event_date, start_time, end_time, status")
          .eq("status", "confirmed")
          .gte("event_date", weekStart)
          .lte("event_date", weekEnd),
        admin
          .from("event_participants")
          .select("event_id, user_id, rsvp_status")
          .in("user_id", participantIds)
          .eq("rsvp_status", "attending"),
        admin
          .from("availability_preferences")
          .select("user_id, day_of_week, start_time, end_time, preference_level")
          .in("user_id", participantIds),
      ]);

    const activeCourseIds = new Set(
      (coursesRes.data ?? []).map((c) => c.id as string)
    );

    // Determinar qué participantes comparten su horario con el solicitante
    const perms = permsRes.data ?? [];
    const allowedScheduleUsers = new Set<string>([user.id]);
    for (const pid of participantIds) {
      if (pid === user.id) continue;
      const hasPerm = perms.some(
        (p) =>
          p.owner_id === pid &&
          (p.viewer_id === user.id || p.viewer_id === null)
      );
      if (hasPerm) allowedScheduleUsers.add(pid);
    }

    const busyByUser: Record<string, Record<number, Interval[]>> = {};
    for (const pid of participantIds) {
      busyByUser[pid] = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
    }

    // 1. Sesiones académicas de quienes comparten disponibilidad
    for (const s of sessionsRes.data ?? []) {
      const uid = s.user_id as string;
      if (!allowedScheduleUsers.has(uid)) continue;
      if (!activeCourseIds.has(s.course_id as string)) continue;
      const day = Number(s.day_of_week);
      if (day < 1 || day > 7) continue;
      const start = parseTimeMinutes(String(s.start_time));
      const end = parseTimeMinutes(String(s.end_time));
      if (end > start) {
        busyByUser[uid][day].push({ start, end });
      }
    }

    // 2. Eventos confirmados de la semana (creador o asistente confirmado)
    const eventsMap = new Map(
      (eventsRes.data ?? []).map((e) => [e.id as string, e])
    );

    for (const ev of eventsRes.data ?? []) {
      const uid = ev.creator_id as string;
      if (!busyByUser[uid] || !allowedScheduleUsers.has(uid)) continue;
      if (!ev.event_date) continue;
      const day = getDayOfWeekFromDate(String(ev.event_date));
      const start = parseTimeMinutes(String(ev.start_time));
      const end = ev.end_time
        ? parseTimeMinutes(String(ev.end_time))
        : start + 45;
      if (day >= 1 && day <= 7 && end > start) {
        busyByUser[uid][day].push({ start, end });
      }
    }

    for (const part of participantsRes.data ?? []) {
      const uid = part.user_id as string;
      if (!busyByUser[uid] || !allowedScheduleUsers.has(uid)) continue;
      const ev = eventsMap.get(part.event_id as string);
      if (!ev || !ev.event_date) continue;
      const day = getDayOfWeekFromDate(String(ev.event_date));
      const start = parseTimeMinutes(String(ev.start_time));
      const end = ev.end_time
        ? parseTimeMinutes(String(ev.end_time))
        : start + 45;
      if (day >= 1 && day <= 7 && end > start) {
        busyByUser[uid][day].push({ start, end });
      }
    }

    // Fusionar intervalos ocupados por usuario y día
    for (const pid of participantIds) {
      for (let d = 1; d <= 7; d++) {
        busyByUser[pid][d] = mergeBusyIntervals(busyByUser[pid][d]);
      }
    }

    // 3. Preferencias de disponibilidad
    const prefsByUser: Record<string, UserPrefInterval[]> = {};
    for (const pid of participantIds) {
      prefsByUser[pid] = [];
    }
    for (const pr of prefsRes.data ?? []) {
      const uid = pr.user_id as string;
      if (!prefsByUser[uid]) continue;
      prefsByUser[uid].push({
        dayOfWeek: Number(pr.day_of_week),
        startMin: parseTimeMinutes(String(pr.start_time)),
        endMin: parseTimeMinutes(String(pr.end_time)),
        level: pr.preference_level as PreferenceLevel,
      });
    }

    // Calcular matriz agregada sin exponer ningún nombre de ramo ni evento
    const result = computeGroupAvailabilityMatrix({
      participantIds,
      weekStart,
      busyByUser,
      prefsByUser,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error interno al cruzar disponibilidad.",
      },
      { status: 500 }
    );
  }
}
