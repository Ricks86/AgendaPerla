import type { SupabaseClient } from "@supabase/supabase-js";
import type { Course, CourseSession, Evaluation } from "@/types";
import { stripSeconds } from "@/utils/timeUtils";

interface DbCourseRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  professor: string;
  details: string;
  is_finished: boolean;
  has_substitutive: boolean;
  substitutive_grade: number | null;
  has_exam: boolean;
  exam_weight: number;
  exam_grade: number | null;
}

interface DbSessionRow {
  id: string;
  course_id: string;
  user_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room: string;
}

interface DbEvaluationRow {
  id: string;
  course_id: string;
  user_id: string;
  title: string;
  date: string;
  time: string;
  notes: string;
  weight: number;
  grade: number | null;
}

export function mapDbToCourses(
  courseRows: DbCourseRow[],
  sessionRows: DbSessionRow[]
): Course[] {
  const sessionsByCourse = new Map<string, CourseSession[]>();
  for (const s of sessionRows) {
    const list = sessionsByCourse.get(s.course_id) ?? [];
    list.push({
      id: s.id,
      courseId: s.course_id,
      dayOfWeek: s.day_of_week,
      startTime: stripSeconds(s.start_time),
      endTime: stripSeconds(s.end_time),
      room: s.room ?? "",
    });
    sessionsByCourse.set(s.course_id, list);
  }

  return courseRows.map((c) => ({
    id: c.id,
    userId: c.user_id,
    name: c.name,
    color: c.color,
    professor: c.professor ?? "",
    details: c.details ?? "",
    isFinished: Boolean(c.is_finished),
    hasSubstitutive: Boolean(c.has_substitutive),
    substitutiveGrade:
      c.substitutive_grade !== null ? Number(c.substitutive_grade) : null,
    hasExam: Boolean(c.has_exam),
    examWeight: c.exam_weight ?? 40,
    examGrade: c.exam_grade !== null ? Number(c.exam_grade) : null,
    sessions: sessionsByCourse.get(c.id) ?? [],
  }));
}

export function mapDbToEvaluations(rows: DbEvaluationRow[]): Evaluation[] {
  return rows.map((e) => ({
    id: e.id,
    userId: e.user_id,
    courseId: e.course_id,
    title: e.title,
    date: e.date,
    time: stripSeconds(e.time),
    notes: e.notes ?? "",
    weight: e.weight,
    grade: e.grade !== null ? Number(e.grade) : null,
  }));
}

export async function fetchAcademicData(
  supabase: SupabaseClient,
  userId: string
): Promise<{ courses: Course[]; evaluations: Evaluation[] }> {
  const [coursesRes, sessionsRes, evalsRes] = await Promise.all([
    supabase
      .from("courses")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("course_sessions")
      .select("*")
      .eq("user_id", userId)
      .order("day_of_week", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase
      .from("evaluations")
      .select("*")
      .eq("user_id", userId)
      .order("date", { ascending: true })
      .order("time", { ascending: true }),
  ]);

  const courses = mapDbToCourses(
    (coursesRes.data as DbCourseRow[]) ?? [],
    (sessionsRes.data as DbSessionRow[]) ?? []
  );
  const evaluations = mapDbToEvaluations(
    (evalsRes.data as DbEvaluationRow[]) ?? []
  );

  return { courses, evaluations };
}

export interface SaveCourseInput {
  name: string;
  color: string;
  professor: string;
  details: string;
  isFinished: boolean;
  hasSubstitutive: boolean;
  substitutiveGrade?: number | null;
  hasExam: boolean;
  examWeight: number;
  examGrade?: number | null;
  sessions: Omit<CourseSession, "id" | "courseId">[];
}

export async function createCourseWithSessions(
  supabase: SupabaseClient,
  userId: string,
  input: SaveCourseInput
): Promise<Course> {
  const { data: courseRow, error: courseErr } = await supabase
    .from("courses")
    .insert({
      user_id: userId,
      name: input.name,
      color: input.color,
      professor: input.professor,
      details: input.details,
      is_finished: input.isFinished,
      has_substitutive: input.hasSubstitutive,
      substitutive_grade: input.substitutiveGrade ?? null,
      has_exam: input.hasExam,
      exam_weight: input.examWeight,
      exam_grade: input.examGrade ?? null,
    })
    .select("*")
    .single();

  if (courseErr || !courseRow) {
    throw new Error(courseErr?.message ?? "No se pudo crear el ramo.");
  }

  let insertedSessions: DbSessionRow[] = [];
  if (input.sessions.length > 0) {
    const { data: sessionRows, error: sessErr } = await supabase
      .from("course_sessions")
      .insert(
        input.sessions.map((s) => ({
          course_id: courseRow.id,
          user_id: userId,
          day_of_week: s.dayOfWeek,
          start_time: s.startTime,
          end_time: s.endTime,
          room: s.room,
        }))
      )
      .select("*");

    if (sessErr) {
      await supabase.from("courses").delete().eq("id", courseRow.id);
      throw new Error(sessErr.message);
    }
    insertedSessions = (sessionRows as DbSessionRow[]) ?? [];
  }

  return mapDbToCourses([courseRow as DbCourseRow], insertedSessions)[0];
}

export async function updateCourseWithSessions(
  supabase: SupabaseClient,
  userId: string,
  courseId: string,
  input: SaveCourseInput
): Promise<Course> {
  const { data: courseRow, error: courseErr } = await supabase
    .from("courses")
    .update({
      name: input.name,
      color: input.color,
      professor: input.professor,
      details: input.details,
      is_finished: input.isFinished,
      has_substitutive: input.hasSubstitutive,
      substitutive_grade: input.substitutiveGrade ?? null,
      has_exam: input.hasExam,
      exam_weight: input.examWeight,
      exam_grade: input.examGrade ?? null,
    })
    .eq("id", courseId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (courseErr || !courseRow) {
    throw new Error(courseErr?.message ?? "No se pudo actualizar el ramo.");
  }

  // Reemplazar sesiones del ramo de forma atómica
  await supabase
    .from("course_sessions")
    .delete()
    .eq("course_id", courseId)
    .eq("user_id", userId);

  let insertedSessions: DbSessionRow[] = [];
  if (input.sessions.length > 0) {
    const { data: sessionRows, error: sessErr } = await supabase
      .from("course_sessions")
      .insert(
        input.sessions.map((s) => ({
          course_id: courseId,
          user_id: userId,
          day_of_week: s.dayOfWeek,
          start_time: s.startTime,
          end_time: s.endTime,
          room: s.room,
        }))
      )
      .select("*");

    if (sessErr) {
      throw new Error(sessErr.message);
    }
    insertedSessions = (sessionRows as DbSessionRow[]) ?? [];
  }

  return mapDbToCourses([courseRow as DbCourseRow], insertedSessions)[0];
}
