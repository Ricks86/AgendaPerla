import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildReminderEmail, sendBrevoEmail } from "@/lib/brevo";
import { stripSeconds } from "@/utils/timeUtils";

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) return false;

  const token = authHeader.slice(prefix.length).trim();
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

/**
 * Convierte "now" en la zona horaria APP_TIMEZONE a un epoch virtual (ms)
 * comparable directamente con Date.UTC(year, month-1, day, hour, minute).
 */
function getNowPartsInTimezone(timeZone: string): {
  nowVirtualMs: number;
  todayIso: string;
} {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = fmt.formatToParts(now);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");

  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour") === 24 ? 0 : get("hour");
  const minute = get("minute");
  const second = get("second");

  const nowVirtualMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const todayIso = `${String(year).padStart(4, "0")}-${String(month).padStart(
    2,
    "0"
  )}-${String(day).padStart(2, "0")}`;

  return { nowVirtualMs, todayIso };
}

function eventDateTimeToVirtualMs(dateStr: string, timeStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = stripSeconds(timeStr).split(":").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
}

async function handleCron(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const timeZone = process.env.APP_TIMEZONE?.trim() || "America/Santiago";
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";

  const { nowVirtualMs, todayIso } = getNowPartsInTimezone(timeZone);
  const admin = createAdminClient();

  const { data: events, error: evErr } = await admin
    .from("events")
    .select("*")
    .eq("status", "confirmed")
    .not("reminder_minutes_before", "is", null)
    .not("event_date", "is", null)
    .gte("event_date", todayIso);

  if (evErr) {
    return NextResponse.json(
      { error: `Error consultando eventos: ${evErr.message}` },
      { status: 500 }
    );
  }

  let checked = 0;
  let sent = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const ev of events ?? []) {
    checked++;
    const reminderMins = Number(ev.reminder_minutes_before);
    if (!ev.event_date || !Number.isFinite(reminderMins) || reminderMins <= 0) {
      skipped++;
      continue;
    }

    const eventVirtualMs = eventDateTimeToVirtualMs(
      String(ev.event_date),
      String(ev.start_time)
    );
    const diffMs = eventVirtualMs - nowVirtualMs;
    const windowMs = reminderMins * 60 * 1000;

    // Debe estar dentro de (now, now + reminder_minutes_before]
    if (diffMs <= 0 || diffMs > windowMs) {
      skipped++;
      continue;
    }

    // Determinar destinatarios según visibilidad
    const { data: participants } = await admin
      .from("event_participants")
      .select("user_id, rsvp_status")
      .eq("event_id", ev.id);

    const declinedIds = new Set(
      (participants ?? [])
        .filter((p) => p.rsvp_status === "not_attending")
        .map((p) => p.user_id as string)
    );

    let candidateIds: string[] = [];
    if (ev.visibility === "private") {
      candidateIds = [ev.creator_id as string];
    } else if (ev.visibility === "shared") {
      const partIds = (participants ?? []).map((p) => p.user_id as string);
      candidateIds = Array.from(new Set([ev.creator_id as string, ...partIds]));
    } else {
      const { data: allProfiles } = await admin
        .from("profiles")
        .select("id")
        .eq("email_notifications", true);
      candidateIds = (allProfiles ?? []).map((p) => p.id as string);
    }

    const eligibleIds = candidateIds.filter((uid) => !declinedIds.has(uid));
    if (eligibleIds.length === 0) {
      skipped++;
      continue;
    }

    const { data: profiles } = await admin
      .from("profiles")
      .select("id, email, display_name, email_notifications")
      .in("id", eligibleIds)
      .eq("email_notifications", true);

    const emailPayload = buildReminderEmail({
      title: ev.title,
      eventDate: String(ev.event_date),
      startTime: stripSeconds(String(ev.start_time)),
      endTime: ev.end_time ? stripSeconds(String(ev.end_time)) : null,
      location: ev.location ?? "",
      description: ev.description ?? "",
      minutesBefore: reminderMins,
      appUrl,
    });

    for (const profile of profiles ?? []) {
      const { data: existingLog } = await admin
        .from("notification_logs")
        .select("id")
        .eq("event_id", ev.id)
        .eq("user_id", profile.id)
        .eq("type", "reminder")
        .maybeSingle();

      if (existingLog) {
        skipped++;
        continue;
      }

      const res = await sendBrevoEmail({
        to: { email: profile.email, name: profile.display_name },
        subject: emailPayload.subject,
        htmlContent: emailPayload.htmlContent,
      });

      if (res.ok) {
        const { error: logErr } = await admin.from("notification_logs").insert({
          event_id: ev.id,
          user_id: profile.id,
          type: "reminder",
        });
        if (logErr) {
          errors.push(`Log error (${ev.id}): ${logErr.message}`);
        } else {
          sent++;
        }
      } else {
        skipped++;
        if (res.error && !res.skipped) {
          errors.push(`Brevo (${profile.email}): ${res.error}`);
        }
      }
    }
  }

  return NextResponse.json(
    { checked, sent, skipped, errors },
    { status: 200 }
  );
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
