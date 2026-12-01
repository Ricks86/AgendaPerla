import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildInviteEmail,
  buildPollConfirmedEmail,
  buildPollCreatedEmail,
  sendBrevoEmail,
  type NotificationType,
} from "@/lib/brevo";
import { stripSeconds } from "@/utils/timeUtils";

interface NotifyEventBody {
  eventId?: string;
  type?: Exclude<NotificationType, "reminder">;
}

export async function POST(request: Request) {
  let body: NotifyEventBody;
  try {
    body = (await request.json()) as NotifyEventBody;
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

    const eventId = body.eventId?.trim();
    const type = body.type;
    if (
      !eventId ||
      (type !== "invite" &&
        type !== "poll_created" &&
        type !== "poll_confirmed")
    ) {
      return NextResponse.json(
        { error: "Parámetros inválidos." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: ev, error: evErr } = await admin
      .from("events")
      .select("*")
      .eq("id", eventId)
      .single();

    if (evErr || !ev || ev.creator_id !== user.id) {
      return NextResponse.json(
        { error: "Evento no encontrado o sin permisos." },
        { status: 403 }
      );
    }

    if (ev.visibility === "private") {
      return NextResponse.json({ ok: true, sent: 0, skipped: 0 });
    }

    const { data: creatorProfile } = await admin
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .single();

    const organizerName = creatorProfile?.display_name ?? "Un amigo";
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
      "http://localhost:3000";

    // Determinar destinatarios (excluyendo al creador)
    let recipientIds: string[] = [];
    if (ev.visibility === "group") {
      const { data: allProfiles } = await admin
        .from("profiles")
        .select("id")
        .eq("email_notifications", true)
        .neq("id", user.id);
      recipientIds = (allProfiles ?? []).map((p) => p.id as string);
    } else if (ev.visibility === "shared") {
      const { data: parts } = await admin
        .from("event_participants")
        .select("user_id")
        .eq("event_id", eventId)
        .neq("user_id", user.id);
      recipientIds = (parts ?? []).map((p) => p.user_id as string);
    }

    if (recipientIds.length === 0) {
      return NextResponse.json({ ok: true, sent: 0, skipped: 0 });
    }

    const { data: recipients } = await admin
      .from("profiles")
      .select("id, email, display_name, email_notifications")
      .in("id", recipientIds)
      .eq("email_notifications", true);

    const eligible = recipients ?? [];
    if (eligible.length === 0) {
      return NextResponse.json({ ok: true, sent: 0, skipped: 0 });
    }

    let emailContent: { subject: string; htmlContent: string };
    if (type === "poll_created") {
      const { data: pollOpts } = await admin
        .from("event_poll_options")
        .select("proposed_date, start_time, end_time")
        .eq("event_id", eventId)
        .order("proposed_date", { ascending: true });

      emailContent = buildPollCreatedEmail({
        title: ev.title,
        organizerName,
        location: ev.location ?? "",
        options: (pollOpts ?? []).map((o) => ({
          proposedDate: o.proposed_date,
          startTime: stripSeconds(o.start_time),
          endTime: o.end_time ? stripSeconds(o.end_time) : null,
        })),
        appUrl,
      });
    } else if (type === "poll_confirmed") {
      emailContent = buildPollConfirmedEmail({
        title: ev.title,
        organizerName,
        eventDate: ev.event_date ?? "",
        startTime: stripSeconds(ev.start_time),
        endTime: ev.end_time ? stripSeconds(ev.end_time) : null,
        location: ev.location ?? "",
        appUrl,
      });
    } else {
      emailContent = buildInviteEmail({
        title: ev.title,
        organizerName,
        eventDate: ev.event_date ?? "",
        startTime: stripSeconds(ev.start_time),
        endTime: ev.end_time ? stripSeconds(ev.end_time) : null,
        location: ev.location ?? "",
        description: ev.description ?? "",
        appUrl,
      });
    }

    let sent = 0;
    let skipped = 0;

    for (const r of eligible) {
      // Idempotencia: verificar log previo
      const { data: existingLog } = await admin
        .from("notification_logs")
        .select("id")
        .eq("event_id", eventId)
        .eq("user_id", r.id)
        .eq("type", type)
        .maybeSingle();

      if (existingLog) {
        skipped++;
        continue;
      }

      const res = await sendBrevoEmail({
        to: { email: r.email, name: r.display_name },
        subject: emailContent.subject,
        htmlContent: emailContent.htmlContent,
      });

      if (res.ok) {
        await admin.from("notification_logs").insert({
          event_id: eventId,
          user_id: r.id,
          type,
        });
        sent++;
      } else {
        skipped++;
        if (!res.skipped) {
          console.error("[notifications/event] Brevo error:", res.error);
        }
      }
    }

    return NextResponse.json({ ok: true, sent, skipped });
  } catch (err) {
    console.error("[notifications/event]", err);
    return NextResponse.json(
      { ok: false, error: "Error interno al notificar." },
      { status: 500 }
    );
  }
}
