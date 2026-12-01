import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { validateCalendarAppExport } from "@/lib/importCalendarApp";
import { fetchAcademicData } from "@/lib/academic";

interface ImportRequestBody {
  rawJson?: string;
  mode?: "append" | "replace";
}

export async function POST(request: Request) {
  let body: ImportRequestBody;
  try {
    body = (await request.json()) as ImportRequestBody;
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

    const mode = body.mode === "replace" ? "replace" : "append";
    const validation = validateCalendarAppExport(body.rawJson ?? "");
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { courses, evaluations } = validation.data;

    if (mode === "replace") {
      // ON DELETE CASCADE elimina course_sessions y evaluations asociadas
      const { error: delErr } = await supabase
        .from("courses")
        .delete()
        .eq("user_id", user.id);

      if (delErr) {
        return NextResponse.json(
          { error: `No se pudo limpiar el módulo actual: ${delErr.message}` },
          { status: 500 }
        );
      }
    }

    const courseIdMap = new Map<string, string>();
    const courseInserts = courses.map((c) => {
      const newId = randomUUID();
      courseIdMap.set(c.sourceId, newId);
      return {
        id: newId,
        user_id: user.id,
        name: c.name,
        color: c.color,
        professor: c.professor,
        details: c.details,
        is_finished: c.isFinished,
        has_substitutive: c.hasSubstitutive,
        substitutive_grade: c.substitutiveGrade,
        has_exam: c.hasExam,
        exam_weight: c.examWeight,
        exam_grade: c.examGrade,
      };
    });

    if (courseInserts.length > 0) {
      const { error: courseErr } = await supabase
        .from("courses")
        .insert(courseInserts);

      if (courseErr) {
        return NextResponse.json(
          { error: `Error al insertar ramos: ${courseErr.message}` },
          { status: 500 }
        );
      }
    }

    const sessionInserts = courses.flatMap((c) => {
      const mappedCourseId = courseIdMap.get(c.sourceId)!;
      return c.sessions.map((s) => ({
        id: randomUUID(),
        course_id: mappedCourseId,
        user_id: user.id,
        day_of_week: s.dayOfWeek,
        start_time: s.startTime,
        end_time: s.endTime,
        room: s.room,
      }));
    });

    if (sessionInserts.length > 0) {
      const { error: sessErr } = await supabase
        .from("course_sessions")
        .insert(sessionInserts);

      if (sessErr) {
        return NextResponse.json(
          { error: `Error al insertar sesiones: ${sessErr.message}` },
          { status: 500 }
        );
      }
    }

    const evalInserts = evaluations.map((ev) => ({
      id: randomUUID(),
      course_id: courseIdMap.get(ev.sourceCourseId)!,
      user_id: user.id,
      title: ev.title,
      date: ev.date,
      time: ev.time,
      notes: ev.notes,
      weight: ev.weight,
      grade: ev.grade,
    }));

    if (evalInserts.length > 0) {
      const { error: evalErr } = await supabase
        .from("evaluations")
        .insert(evalInserts);

      if (evalErr) {
        return NextResponse.json(
          { error: `Error al insertar evaluaciones: ${evalErr.message}` },
          { status: 500 }
        );
      }
    }

    const freshData = await fetchAcademicData(supabase, user.id);

    return NextResponse.json(
      {
        ok: true,
        summary: validation.data.summary,
        courses: freshData.courses,
        evaluations: freshData.evaluations,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error interno al importar datos.",
      },
      { status: 500 }
    );
  }
}
