"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, CalendarPlus, Upload } from "lucide-react";
import type { Course, Evaluation } from "@/types";
import { UpcomingReminders } from "./UpcomingReminders";
import { GradesGuideView } from "./GradesGuideView";
import { CourseModal } from "./CourseModal";
import { EvaluationModal } from "./EvaluationModal";
import { ImportCalendarModal } from "./ImportCalendarModal";

interface AcademicClientProps {
  userId: string;
  initialCourses: Course[];
  initialEvaluations: Evaluation[];
}

export function AcademicClient({
  userId,
  initialCourses,
  initialEvaluations,
}: AcademicClientProps) {
  const searchParams = useSearchParams();
  const initialAction = searchParams.get("action");

  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [evaluations, setEvaluations] =
    useState<Evaluation[]>(initialEvaluations);

  const [courseModalOpen, setCourseModalOpen] = useState(
    initialAction === "new-course"
  );
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  const [evalModalOpen, setEvalModalOpen] = useState(
    initialAction === "new-eval" && initialCourses.length > 0
  );
  const [editingEval, setEditingEval] = useState<Evaluation | null>(null);
  const [defaultEvalCourseId, setDefaultEvalCourseId] = useState<
    string | undefined
  >(undefined);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const handleOpenAddCourse = () => {
    setEditingCourse(null);
    setCourseModalOpen(true);
  };

  const handleOpenEditCourse = (course: Course) => {
    setEditingCourse(course);
    setCourseModalOpen(true);
  };

  const handleOpenAddEval = (courseId?: string) => {
    setEditingEval(null);
    setDefaultEvalCourseId(courseId);
    setEvalModalOpen(true);
  };

  const handleOpenEditEval = (ev: Evaluation) => {
    setEditingEval(ev);
    setDefaultEvalCourseId(undefined);
    setEvalModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Ramos y Notas
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Administra tus asignaturas, evaluaciones y proyecciones de aprobación.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => setImportModalOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
          >
            <Upload className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Importar Horario y Notas</span>
          </motion.button>

          {courses.length > 0 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => handleOpenAddEval()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
            >
              <CalendarPlus className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Nueva Evaluación</span>
            </motion.button>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleOpenAddCourse}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo Ramo</span>
          </motion.button>
        </div>
      </div>

      <UpcomingReminders
        courses={courses}
        evaluations={evaluations}
        onAddEvaluation={courses.length > 0 ? () => handleOpenAddEval() : undefined}
        onEditEvaluation={handleOpenEditEval}
      />

      <GradesGuideView
        userId={userId}
        courses={courses}
        evaluations={evaluations}
        onAddCourse={handleOpenAddCourse}
        onAddEvaluation={handleOpenAddEval}
        onEditCourse={handleOpenEditCourse}
        onEditEvaluation={handleOpenEditEval}
        onUpdateEvaluationLocal={(updated) =>
          setEvaluations((prev) =>
            prev.map((e) => (e.id === updated.id ? updated : e))
          )
        }
        onDeleteEvaluationLocal={(evalId) =>
          setEvaluations((prev) => prev.filter((e) => e.id !== evalId))
        }
        onUpdateCourseLocal={(updated) =>
          setCourses((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c))
          )
        }
      />

      <CourseModal
        isOpen={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        userId={userId}
        editingCourse={editingCourse}
        onSaved={(saved, isNew) => {
          setCourses((prev) =>
            isNew
              ? [...prev, saved]
              : prev.map((c) => (c.id === saved.id ? saved : c))
          );
        }}
        onDeleted={(courseId) => {
          setCourses((prev) => prev.filter((c) => c.id !== courseId));
          setEvaluations((prev) => prev.filter((e) => e.courseId !== courseId));
        }}
      />

      <EvaluationModal
        isOpen={evalModalOpen}
        onClose={() => setEvalModalOpen(false)}
        userId={userId}
        courses={courses}
        evaluations={evaluations}
        editingEvaluation={editingEval}
        defaultCourseId={defaultEvalCourseId}
        onSaved={(saved, isNew) => {
          setEvaluations((prev) =>
            isNew
              ? [...prev, saved]
              : prev.map((e) => (e.id === saved.id ? saved : e))
          );
        }}
        onDeleted={(evalId) => {
          setEvaluations((prev) => prev.filter((e) => e.id !== evalId));
        }}
      />

      <ImportCalendarModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImported={(nextCourses, nextEvaluations) => {
          setCourses(nextCourses);
          setEvaluations(nextEvaluations);
        }}
      />
    </div>
  );
}
