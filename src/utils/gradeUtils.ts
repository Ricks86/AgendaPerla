import type { Course, Evaluation } from "@/types";

export interface ParsedChileanGrade {
  valid: boolean;
  value: number | null;
  formatted: string;
}

/**
 * Parsea una nota en escala chilena (1.0 - 7.0) con autocompletado inteligente:
 * - "63" -> 6.3 ("6.3")
 * - "5"  -> 5.0 ("5.0")
 * - "5,2" o "5.2" -> 5.2 ("5.2")
 * - "" -> null ("")
 */
export function parseChileanGrade(raw: string): ParsedChileanGrade {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") {
    return { valid: true, value: null, formatted: "" };
  }

  let num: number;
  if (/^\d{2}$/.test(trimmed)) {
    num = parseInt(trimmed, 10) / 10;
  } else if (/^\d$/.test(trimmed)) {
    num = parseInt(trimmed, 10);
  } else {
    num = parseFloat(trimmed);
  }

  if (Number.isNaN(num)) {
    return { valid: false, value: null, formatted: raw };
  }

  const rounded = Math.round(num * 10) / 10;
  if (rounded < 1.0 || rounded > 7.0) {
    return { valid: false, value: null, formatted: raw };
  }

  return { valid: true, value: rounded, formatted: rounded.toFixed(1) };
}

export interface PresentationGradeResult {
  presentationGrade: number | null;
  evaluatedWeight: number;
  totalConfiguredWeight: number;
  accumulatedPoints: number;
  replacedEvaluationId: string | null;
  effectiveEvaluations: {
    evaluation: Evaluation;
    effectiveGrade: number | null;
    isReplaced: boolean;
  }[];
}

export interface RequiredGradeResult {
  requiredGrade: number | null;
  isPossible: boolean;
  alreadyPassed: boolean;
  message: string;
}

export interface WorstCaseScenario {
  worstPresentationGrade: number;
  worstFinalGrade: number | null;
  isMathematicallyApproved: boolean;
  pointsEvaluated: number;
  remainingWeight: number;
  examGradeNeededInWorstCase: number | null;
  examNeededMessage: string | null;
  regularGradeNeededToPass: number | null;
  regularNeededMessage: string | null;
  substitutiveAnalysis?: {
    applies: boolean;
    targetTitle: string | null;
    targetWeight: number | null;
    currentOrWorstGrade: number | null;
    neededGrade: number | null;
    isPossible: boolean;
    alreadyPassed: boolean;
    message: string;
  };
}

export interface CourseAcademicSummary {
  presentationGrade: number | null;
  finalGrade: number | null;
  evaluatedWeight: number;
  totalConfiguredWeight: number;
  remainingWeight: number;
  hasExam: boolean;
  examWeight: number;
  examGrade: number | null;
  hasSubstitutive: boolean;
  substitutiveGrade: number | null;
  replacedEvaluationId: string | null;
  requiredForPresentation: RequiredGradeResult | null;
  requiredForExam: RequiredGradeResult | null;
  worstCase: WorstCaseScenario;
  overallStatus: "aprobado" | "reprobado" | "en_riesgo" | "en_curso";
  statusLabel: string;
}

export function calculatePresentationGrade(
  evaluations: Evaluation[],
  substitutiveGrade?: number | null
): PresentationGradeResult {
  const totalConfiguredWeight = evaluations.reduce(
    (sum, e) => sum + (e.weight || 0),
    0
  );

  const gradedEvals = evaluations.filter(
    (e) =>
      e.grade !== null &&
      e.grade !== undefined &&
      !Number.isNaN(e.grade) &&
      e.grade >= 1.0
  );

  if (gradedEvals.length === 0) {
    return {
      presentationGrade: null,
      evaluatedWeight: 0,
      totalConfiguredWeight,
      accumulatedPoints: 0,
      replacedEvaluationId: null,
      effectiveEvaluations: evaluations.map((e) => ({
        evaluation: e,
        effectiveGrade: e.grade ?? null,
        isReplaced: false,
      })),
    };
  }

  let lowestEvalId: string | null = null;
  let lowestGradeVal = 8.0;

  gradedEvals.forEach((e) => {
    if (e.grade! < lowestGradeVal) {
      lowestGradeVal = e.grade!;
      lowestEvalId = e.id;
    }
  });

  const hasValidSubstitutive =
    substitutiveGrade !== null &&
    substitutiveGrade !== undefined &&
    !Number.isNaN(substitutiveGrade) &&
    substitutiveGrade >= 1.0;

  const doesSubstitutiveApply =
    hasValidSubstitutive &&
    lowestEvalId !== null &&
    substitutiveGrade! > lowestGradeVal;

  const replacedEvaluationId = doesSubstitutiveApply ? lowestEvalId : null;

  const effectiveEvaluations = evaluations.map((e) => {
    const isThisReplaced = e.id === replacedEvaluationId;
    const effectiveGrade = isThisReplaced ? substitutiveGrade! : e.grade ?? null;
    return {
      evaluation: e,
      effectiveGrade,
      isReplaced: isThisReplaced,
    };
  });

  let evaluatedWeight = 0;
  let weightedPointsSum = 0;

  effectiveEvaluations.forEach(({ effectiveGrade, evaluation }) => {
    if (
      effectiveGrade !== null &&
      !Number.isNaN(effectiveGrade) &&
      effectiveGrade >= 1.0
    ) {
      const weight = evaluation.weight || 0;
      evaluatedWeight += weight;
      weightedPointsSum += effectiveGrade * weight;
    }
  });

  if (evaluatedWeight === 0) {
    return {
      presentationGrade: null,
      evaluatedWeight: 0,
      totalConfiguredWeight,
      accumulatedPoints: 0,
      replacedEvaluationId: null,
      effectiveEvaluations,
    };
  }

  const rawPresentationGrade = weightedPointsSum / evaluatedWeight;
  const presentationGrade = Math.round(rawPresentationGrade * 10) / 10;
  const accumulatedPoints = Math.round((weightedPointsSum / 100) * 10) / 10;

  return {
    presentationGrade,
    evaluatedWeight,
    totalConfiguredWeight,
    accumulatedPoints,
    replacedEvaluationId,
    effectiveEvaluations,
  };
}

export function calculateFinalGrade(
  presentationGrade: number | null,
  examGrade?: number | null,
  examWeight: number = 40,
  hasExam: boolean = false
): number | null {
  if (presentationGrade === null) return null;
  if (!hasExam) return presentationGrade;

  if (
    examGrade !== null &&
    examGrade !== undefined &&
    !Number.isNaN(examGrade) &&
    examGrade >= 1.0
  ) {
    const safeExamWeight = Math.min(100, Math.max(0, examWeight));
    const presWeight = 100 - safeExamWeight;
    const rawFinal =
      presentationGrade * (presWeight / 100) +
      examGrade * (safeExamWeight / 100);
    return Math.round(rawFinal * 10) / 10;
  }

  return null;
}

export function calculateRequiredGrade(
  currentAccumulatedPoints: number,
  remainingWeight: number,
  targetGrade: number = 4.0
): RequiredGradeResult {
  if (remainingWeight <= 0) {
    const passed = currentAccumulatedPoints >= targetGrade;
    return {
      requiredGrade: null,
      isPossible: passed,
      alreadyPassed: passed,
      message: passed ? "Aprobado" : "Reprobado (sin evaluaciones restantes)",
    };
  }

  const rawRequired =
    (targetGrade - currentAccumulatedPoints) / (remainingWeight / 100);
  const roundedRequired = Math.ceil(rawRequired * 10) / 10;

  if (roundedRequired <= 1.0) {
    return {
      requiredGrade: 1.0,
      isPossible: true,
      alreadyPassed: true,
      message: "¡Aprobado! Matemáticamente ya aseguraste el 4.0",
    };
  }

  if (roundedRequired > 7.0) {
    return {
      requiredGrade: roundedRequired,
      isPossible: false,
      alreadyPassed: false,
      message: `Necesitarías un ${roundedRequired.toFixed(1)} en lo que resta (Matemáticamente imposible)`,
    };
  }

  return {
    requiredGrade: roundedRequired,
    isPossible: true,
    alreadyPassed: false,
    message: `Necesitas un ${roundedRequired.toFixed(1)} en lo que resta para aprobar`,
  };
}

export function calculateWorstCaseScenario(
  course: Course,
  evaluations: Evaluation[]
): WorstCaseScenario {
  const courseEvals = evaluations.filter((e) => e.courseId === course.id);
  const gradedEvals = courseEvals.filter(
    (e) =>
      e.grade !== null &&
      e.grade !== undefined &&
      !Number.isNaN(e.grade) &&
      e.grade >= 1.0
  );

  let pointsEvaluated = 0;
  let evaluatedWeight = 0;

  gradedEvals.forEach((e) => {
    const w = e.weight || 0;
    evaluatedWeight += w;
    pointsEvaluated += (e.grade! * w) / 100;
  });

  const remainingWeight = Math.max(0, 100 - evaluatedWeight);
  const worstPointsPres = pointsEvaluated + (1.0 * remainingWeight) / 100;
  const worstPresentationGrade = Math.round(worstPointsPres * 10) / 10;

  const hasExam = Boolean(course.hasExam);
  const examWeight = course.examWeight || 40;
  const examGrade = course.examGrade ?? null;
  const presWeight = 100 - examWeight;

  let worstFinalGrade: number | null = null;
  let isMathematicallyApproved = false;
  let examGradeNeededInWorstCase: number | null = null;
  let examNeededMessage: string | null = null;
  let regularGradeNeededToPass: number | null = null;
  let regularNeededMessage: string | null = null;

  if (!hasExam) {
    worstFinalGrade = worstPresentationGrade;
    if (worstPresentationGrade >= 4.0) {
      isMathematicallyApproved = true;
      regularNeededMessage = `¡Matemáticamente aprobado! Incluso con 1.0 en el ${remainingWeight}% restante, tu final sería ${worstPresentationGrade.toFixed(1)}.`;
    } else {
      isMathematicallyApproved = false;
      if (remainingWeight > 0) {
        const rawReq = (4.0 - pointsEvaluated) / (remainingWeight / 100);
        const reqRounded = Math.ceil(rawReq * 10) / 10;
        regularGradeNeededToPass = reqRounded;
        if (reqRounded > 7.0) {
          regularNeededMessage = `Reprobado inevitable: necesitarías un ${reqRounded.toFixed(1)} en el ${remainingWeight}% restante (imposible).`;
        } else {
          regularNeededMessage = `Necesitas promediar mínimo un ${reqRounded.toFixed(1)} en el ${remainingWeight}% restante para aprobar.`;
        }
      } else {
        regularNeededMessage = `Reprobado: tu nota final es ${worstPresentationGrade.toFixed(1)}.`;
      }
    }
  } else {
    const ptsPresInFinal = (worstPointsPres * presWeight) / 100;

    if (examGrade !== null && !Number.isNaN(examGrade) && examGrade >= 1.0) {
      worstFinalGrade =
        Math.round((ptsPresInFinal + (examGrade * examWeight) / 100) * 10) / 10;
      isMathematicallyApproved = worstFinalGrade >= 4.0;
      examNeededMessage = isMathematicallyApproved
        ? `¡Aprobado con examen rendido! Nota final mínima: ${worstFinalGrade.toFixed(1)}.`
        : `Reprobado con examen rendido (${worstFinalGrade.toFixed(1)}).`;
    } else {
      const absoluteWorstNF = ptsPresInFinal + (1.0 * examWeight) / 100;
      worstFinalGrade = Math.round(absoluteWorstNF * 10) / 10;

      const neededFromExam = (4.0 - ptsPresInFinal) / (examWeight / 100);
      const neededExamRounded = Math.ceil(neededFromExam * 10) / 10;
      examGradeNeededInWorstCase = neededExamRounded;

      if (neededExamRounded <= 1.0) {
        isMathematicallyApproved = true;
        examNeededMessage = `¡Matemáticamente aprobado! Incluso con 1.0 en el ${remainingWeight}% restante y 1.0 en el examen, tu final no baja de ${worstFinalGrade.toFixed(1)}.`;
      } else if (neededExamRounded <= 7.0) {
        isMathematicallyApproved = false;
        examNeededMessage = `En el peor caso (NP ${worstPresentationGrade.toFixed(1)}), necesitas un ${neededExamRounded.toFixed(1)} en el Examen Final (${examWeight}%) para aprobar.`;
      } else {
        isMathematicallyApproved = false;
        examNeededMessage = `En el peor escenario, el examen no alcanzaría (necesitarías ${neededExamRounded.toFixed(1)}). Suma puntos en las evaluaciones restantes.`;
      }
    }
  }

  let substitutiveAnalysis: WorstCaseScenario["substitutiveAnalysis"] = undefined;

  if (course.hasSubstitutive) {
    if (isMathematicallyApproved) {
      substitutiveAnalysis = {
        applies: true,
        targetTitle: null,
        targetWeight: null,
        currentOrWorstGrade: null,
        neededGrade: null,
        isPossible: true,
        alreadyPassed: true,
        message:
          "¡No requieres prueba sustitutiva! Tienes la aprobación asegurada incluso en el peor caso.",
      };
    } else {
      const simulatedEvals = courseEvals.map((e) => ({
        title: e.title,
        weight: e.weight || 0,
        grade:
          e.grade !== null &&
          e.grade !== undefined &&
          !Number.isNaN(e.grade) &&
          e.grade >= 1.0
            ? e.grade
            : 1.0,
      }));

      if (simulatedEvals.length > 0) {
        const lowestEval = [...simulatedEvals].sort((a, b) => a.grade - b.grade)[0];
        const targetTitle = lowestEval.title;
        const targetWeight = lowestEval.weight;
        const currentOrWorstGrade = lowestEval.grade;

        if (!hasExam) {
          const pointsNeeded = 4.0 - worstPointsPres;
          if (targetWeight > 0) {
            const rawSubst =
              currentOrWorstGrade + pointsNeeded / (targetWeight / 100);
            const substRounded = Math.ceil(rawSubst * 10) / 10;
            const isPossible = substRounded <= 7.0;
            substitutiveAnalysis = {
              applies: true,
              targetTitle,
              targetWeight,
              currentOrWorstGrade,
              neededGrade: substRounded,
              isPossible,
              alreadyPassed: false,
              message: isPossible
                ? `Reemplazando ${targetTitle} (${currentOrWorstGrade.toFixed(1)}, ${targetWeight}%), necesitarías un ${substRounded.toFixed(1)} en la sustitutiva.`
                : `Reemplazando ${targetTitle} (${targetWeight}%), necesitarías ${substRounded.toFixed(1)} (> 7.0) en la sustitutiva.`,
            };
          }
        } else {
          const ptsPresInFinal = (worstPointsPres * presWeight) / 100;
          const absWorstNF = ptsPresInFinal + (1.0 * examWeight) / 100;
          const ptsNeededFinal = 4.0 - absWorstNF;

          if (ptsNeededFinal > 0 && targetWeight > 0) {
            const ptsNeededPres = ptsNeededFinal / (presWeight / 100);
            const rawSubst =
              currentOrWorstGrade + ptsNeededPres / (targetWeight / 100);
            const substRounded = Math.ceil(rawSubst * 10) / 10;
            const isPossible = substRounded <= 7.0;
            substitutiveAnalysis = {
              applies: true,
              targetTitle,
              targetWeight,
              currentOrWorstGrade,
              neededGrade: substRounded,
              isPossible,
              alreadyPassed: false,
              message: isPossible
                ? `Si el examen fuera 1.0, reemplazando ${targetTitle} (${currentOrWorstGrade.toFixed(1)}, ${targetWeight}%) necesitarías un ${substRounded.toFixed(1)} en la sustitutiva.`
                : `Reemplazando ${targetTitle} necesitarías ${substRounded.toFixed(1)} (> 7.0) en la sustitutiva si en el examen sacaras 1.0.`,
            };
          } else {
            substitutiveAnalysis = {
              applies: true,
              targetTitle,
              targetWeight,
              currentOrWorstGrade,
              neededGrade: 1.0,
              isPossible: true,
              alreadyPassed: true,
              message:
                "Tu promedio de presentación en el peor caso ya es suficiente sin necesidad de sustitutiva.",
            };
          }
        }
      }
    }
  }

  return {
    worstPresentationGrade,
    worstFinalGrade,
    isMathematicallyApproved,
    pointsEvaluated,
    remainingWeight,
    examGradeNeededInWorstCase,
    examNeededMessage,
    regularGradeNeededToPass,
    regularNeededMessage,
    substitutiveAnalysis,
  };
}

export function getCourseAcademicSummary(
  course: Course,
  allEvaluations: Evaluation[]
): CourseAcademicSummary {
  const courseEvals = allEvaluations.filter((e) => e.courseId === course.id);

  const presResult = calculatePresentationGrade(
    courseEvals,
    course.substitutiveGrade
  );
  const hasExam = Boolean(course.hasExam);
  const examWeight = course.examWeight || 40;
  const examGrade = course.examGrade ?? null;

  const finalGrade = calculateFinalGrade(
    presResult.presentationGrade,
    examGrade,
    examWeight,
    hasExam
  );

  const remainingEvalWeight = Math.max(0, 100 - presResult.evaluatedWeight);

  let requiredForPresentation: RequiredGradeResult | null = null;
  if (remainingEvalWeight > 0) {
    requiredForPresentation = calculateRequiredGrade(
      presResult.accumulatedPoints,
      remainingEvalWeight,
      4.0
    );
  }

  let requiredForExam: RequiredGradeResult | null = null;
  if (hasExam && presResult.presentationGrade !== null && examGrade === null) {
    const presWeight = 100 - examWeight;
    const pointsFromPres = (presResult.presentationGrade * presWeight) / 100;
    requiredForExam = calculateRequiredGrade(pointsFromPres, examWeight, 4.0);
  }

  const worstCase = calculateWorstCaseScenario(course, allEvaluations);

  let overallStatus: CourseAcademicSummary["overallStatus"] = "en_curso";
  let statusLabel = "En curso";

  if (finalGrade !== null) {
    if (finalGrade >= 4.0) {
      overallStatus = "aprobado";
      statusLabel = `Aprobado (${finalGrade.toFixed(1)})`;
    } else {
      overallStatus = "reprobado";
      statusLabel = `Reprobado (${finalGrade.toFixed(1)})`;
    }
  } else if (worstCase.isMathematicallyApproved) {
    overallStatus = "aprobado";
    statusLabel = "¡Matemáticamente Aprobado!";
  } else if (hasExam && worstCase.examGradeNeededInWorstCase !== null) {
    if (worstCase.examGradeNeededInWorstCase > 7.0) {
      overallStatus = "reprobado";
      statusLabel = "Examen > 7.0 en peor caso";
    } else if (worstCase.examGradeNeededInWorstCase >= 5.0) {
      overallStatus = "en_riesgo";
      statusLabel = `Examen mín: ${worstCase.examGradeNeededInWorstCase.toFixed(1)}`;
    } else {
      overallStatus = "en_curso";
      statusLabel = `Examen mín: ${worstCase.examGradeNeededInWorstCase.toFixed(1)}`;
    }
  } else if (!hasExam && worstCase.regularGradeNeededToPass !== null) {
    if (worstCase.regularGradeNeededToPass > 7.0) {
      overallStatus = "reprobado";
      statusLabel = "Reprobado inevitable";
    } else if (worstCase.regularGradeNeededToPass >= 5.0) {
      overallStatus = "en_riesgo";
      statusLabel = `En riesgo (Mín: ${worstCase.regularGradeNeededToPass.toFixed(1)})`;
    } else {
      overallStatus = "en_curso";
      statusLabel = `Nota mín: ${worstCase.regularGradeNeededToPass.toFixed(1)}`;
    }
  }

  return {
    presentationGrade: presResult.presentationGrade,
    finalGrade,
    evaluatedWeight: presResult.evaluatedWeight,
    totalConfiguredWeight: presResult.totalConfiguredWeight,
    remainingWeight: remainingEvalWeight,
    hasExam,
    examWeight,
    examGrade,
    hasSubstitutive: Boolean(course.hasSubstitutive),
    substitutiveGrade: course.substitutiveGrade ?? null,
    replacedEvaluationId: presResult.replacedEvaluationId,
    requiredForPresentation,
    requiredForExam,
    worstCase,
    overallStatus,
    statusLabel,
  };
}
