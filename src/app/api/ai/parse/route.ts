import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { parseScheduleWithGemini } from "@/lib/gemini";

const MAX_PROMPT_LENGTH = 400;
const MIN_PROMPT_LENGTH = 5;
const RATE_LIMIT_MAX = 15;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hora

// Rate limiter en memoria por user_id
const userRequestTimestamps = new Map<string, number[]>();

function checkAndConsumeRateLimit(userId: string): {
  allowed: boolean;
  remaining: number;
} {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (userRequestTimestamps.get(userId) ?? []).filter(
    (ts) => ts > cutoff
  );

  if (recent.length >= RATE_LIMIT_MAX) {
    userRequestTimestamps.set(userId, recent);
    return { allowed: false, remaining: 0 };
  }

  recent.push(now);
  userRequestTimestamps.set(userId, recent);
  return { allowed: true, remaining: RATE_LIMIT_MAX - recent.length };
}

function getLocalDateTimeContext(timeZone: string): {
  isoLocal: string;
  dayName: string;
} {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hr = get("hour") === "24" ? "00" : get("hour");
  const isoLocal = `${get("year")}-${get("month")}-${get("day")} ${hr}:${get(
    "minute"
  )}`;

  const dayName = new Intl.DateTimeFormat("es-CL", {
    timeZone,
    weekday: "long",
  }).format(now);

  return { isoLocal, dayName };
}

export async function POST(request: Request) {
  let body: { prompt?: string };
  try {
    body = (await request.json()) as { prompt?: string };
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

    const prompt = body.prompt?.trim() ?? "";
    if (prompt.length < MIN_PROMPT_LENGTH || prompt.length > MAX_PROMPT_LENGTH) {
      return NextResponse.json(
        {
          error: `Tu mensaje debe tener entre ${MIN_PROMPT_LENGTH} y ${MAX_PROMPT_LENGTH} caracteres.`,
        },
        { status: 400 }
      );
    }

    const rate = checkAndConsumeRateLimit(user.id);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Alcanzaste el límite de 15 consultas por hora del asistente IA. Intenta más tarde.",
        },
        { status: 429 }
      );
    }

    const { data: members } = await supabase
      .from("profiles")
      .select("id, display_name")
      .order("display_name", { ascending: true });

    const timeZone = process.env.APP_TIMEZONE?.trim() || "America/Santiago";
    const { isoLocal, dayName } = getLocalDateTimeContext(timeZone);

    const parsed = await parseScheduleWithGemini({
      prompt,
      currentDateTimeIso: isoLocal,
      currentDayName: dayName,
      timeZone,
      members: (members as { id: string; display_name: string }[]) ?? [],
      currentUserId: user.id,
    });

    return NextResponse.json(
      { parsed, remainingRequests: rate.remaining },
      { status: 200 }
    );
  } catch (err) {
    console.error("[POST /api/ai/parse]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo interpretar tu solicitud.",
      },
      { status: 500 }
    );
  }
}
