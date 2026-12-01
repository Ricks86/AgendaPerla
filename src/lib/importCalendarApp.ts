export interface ImportedSession {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
}

export interface ImportedCourse {
  sourceId: string;
  name: string;
  color: string;
  professor: string;
  details: string;
  isFinished: boolean;
  hasSubstitutive: boolean;
  substitutiveGrade: number | null;
  hasExam: boolean;
  examWeight: number;
  examGrade: number | null;
  sessions: ImportedSession[];
}

export interface ImportedEvaluation {
  sourceCourseId: string;
  title: string;
  date: string;
  time: string;
  notes: string;
  weight: number;
  grade: number | null;
}

export interface ValidatedImportData {
  courses: ImportedCourse[];
  evaluations: ImportedEvaluation[];
  summary: {
    coursesCount: number;
    sessionsCount: number;
    evaluationsCount: number;
  };
}

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseOptionalGrade(
  val: unknown,
  label: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (val === null || val === undefined || val === "") {
    return { ok: true, value: null };
  }
  const num = typeof val === "number" ? val : Number(val);
  if (Number.isNaN(num) || num < 1.0 || num > 7.0) {
    return {
      ok: false,
      error: `${label} fuera de rango chileno (debe ser entre 1.0 y 7.0 o null).`,
    };
  }
  return { ok: true, value: Math.round(num * 10) / 10 };
}

export function validateCalendarAppExport(
  rawText: string
):
  | { ok: true; data: ValidatedImportData }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: "El contenido no es un JSON válido. Revisa el archivo o texto pegado.",
    };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "El JSON debe ser un objeto válido." };
  }

  const root = parsed as Record<string, unknown>;
  if (root.version !== 1) {
    return {
      ok: false,
      error: `Versión de exportación no soportada (se esperaba version: 1, recibido: ${String(
        root.version
      )}).`,
    };
  }

  if (!Array.isArray(root.courses) || !Array.isArray(root.evaluations)) {
    return {
      ok: false,
      error: "El JSON debe contener los arreglos 'courses' y 'evaluations'.",
    };
  }

  const courses: ImportedCourse[] = [];
  const courseIds = new Set<string>();
  let sessionsCount = 0;

  for (let i = 0; i < root.courses.length; i++) {
    const item = root.courses[i];
    if (!item || typeof item !== "object") {
      return { ok: false, error: `El ramo #${i + 1} tiene formato inválido.` };
    }
    const c = item as Record<string, unknown>;

    const sourceId = typeof c.id === "string" && c.id.trim() ? c.id.trim() : "";
    const name = typeof c.name === "string" && c.name.trim() ? c.name.trim() : "";
    if (!sourceId || !name) {
      return {
        ok: false,
        error: `El ramo #${i + 1} debe tener 'id' y 'name' válidos.`,
      };
    }

    const subGradeRes = parseOptionalGrade(
      c.substitutiveGrade,
      `Nota sustitutiva de "${name}"`
    );
    if (!subGradeRes.ok) return subGradeRes;

    const examGradeRes = parseOptionalGrade(
      c.examGrade,
      `Nota de examen de "${name}"`
    );
    if (!examGradeRes.ok) return examGradeRes;

    const examWeightRaw =
      c.examWeight !== undefined && c.examWeight !== null
        ? Number(c.examWeight)
        : 40;
    const examWeight =
      Number.isFinite(examWeightRaw) && examWeightRaw >= 1 && examWeightRaw <= 99
        ? Math.round(examWeightRaw)
        : 40;

    const rawSessions = Array.isArray(c.sessions) ? c.sessions : [];
    const sessions: ImportedSession[] = [];

    for (let j = 0; j < rawSessions.length; j++) {
      const sObj = rawSessions[j];
      if (!sObj || typeof sObj !== "object") {
        return {
          ok: false,
          error: `La sesión #${j + 1} de "${name}" es inválida.`,
        };
      }
      const s = sObj as Record<string, unknown>;
      const dayOfWeek = Number(s.dayOfWeek);
      if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
        return {
          ok: false,
          error: `El día de la sesión #${j + 1} de "${name}" debe estar entre 1 y 7.`,
        };
      }
      const startTime = typeof s.startTime === "string" ? s.startTime.trim() : "";
      const endTime = typeof s.endTime === "string" ? s.endTime.trim() : "";
      if (!TIME_24H_REGEX.test(startTime) || !TIME_24H_REGEX.test(endTime)) {
        return {
          ok: false,
          error: `Las horas de la sesión #${j + 1} de "${name}" deben tener formato HH:mm (24h).`,
        };
      }
      if (startTime >= endTime) {
        return {
          ok: false,
          error: `En "${name}", la hora de inicio (${startTime}) debe ser menor a la de término (${endTime}).`,
        };
      }

      sessions.push({
        dayOfWeek,
        startTime,
        endTime,
        room: typeof s.room === "string" ? s.room.trim() : "",
      });
      sessionsCount++;
    }

    courseIds.add(sourceId);
    courses.push({
      sourceId,
      name,
      color:
        typeof c.color === "string" && c.color.trim()
          ? c.color.trim()
          : "#10B981",
      professor: typeof c.professor === "string" ? c.professor.trim() : "",
      details: typeof c.details === "string" ? c.details.trim() : "",
      isFinished: Boolean(c.isFinished),
      hasSubstitutive: Boolean(c.hasSubstitutive),
      substitutiveGrade: subGradeRes.value,
      hasExam: Boolean(c.hasExam),
      examWeight,
      examGrade: examGradeRes.value,
      sessions,
    });
  }

  const evaluations: ImportedEvaluation[] = [];
  for (let i = 0; i < root.evaluations.length; i++) {
    const item = root.evaluations[i];
    if (!item || typeof item !== "object") {
      return {
        ok: false,
        error: `La evaluación #${i + 1} tiene formato inválido.`,
      };
    }
    const ev = item as Record<string, unknown>;
    const sourceCourseId =
      typeof ev.courseId === "string" ? ev.courseId.trim() : "";
    const title = typeof ev.title === "string" ? ev.title.trim() : "";
    const date = typeof ev.date === "string" ? ev.date.trim() : "";
    const timeRaw =
      typeof ev.time === "string" && ev.time.trim()
        ? ev.time.trim()
        : "08:30";

    if (!sourceCourseId || !courseIds.has(sourceCourseId)) {
      return {
        ok: false,
        error: `La evaluación "${title || `#${i + 1}`}" apunta a un ramo inexistente (${sourceCourseId}).`,
      };
    }
    if (!title) {
      return {
        ok: false,
        error: `La evaluación #${i + 1} no tiene título.`,
      };
    }
    if (!DATE_ISO_REGEX.test(date)) {
      return {
        ok: false,
        error: `La fecha de "${title}" debe tener formato YYYY-MM-DD.`,
      };
    }
    if (!TIME_24H_REGEX.test(timeRaw)) {
      return {
        ok: false,
        error: `La hora de "${title}" debe tener formato HH:mm (24h).`,
      };
    }

    const weight = Math.round(Number(ev.weight));
    if (!Number.isFinite(weight) || weight < 1 || weight > 100) {
      return {
        ok: false,
        error: `La ponderación de "${title}" debe estar entre 1 y 100.`,
      };
    }

    const gradeRes = parseOptionalGrade(ev.grade, `Nota de "${title}"`);
    if (!gradeRes.ok) return gradeRes;

    evaluations.push({
      sourceCourseId,
      title,
      date,
      time: timeRaw,
      notes: typeof ev.notes === "string" ? ev.notes.trim() : "",
      weight,
      grade: gradeRes.value,
    });
  }

  return {
    ok: true,
    data: {
      courses,
      evaluations,
      summary: {
        coursesCount: courses.length,
        sessionsCount,
        evaluationsCount: evaluations.length,
      },
    },
  };
}
