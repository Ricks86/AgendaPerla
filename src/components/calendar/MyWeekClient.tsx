"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, GraduationCap, CalendarPlus } from "lucide-react";
import type {
  CalendarEvent,
  Course,
  Evaluation,
  EventCategory,
  GroupMember,
} from "@/types";
import { WeeklyGrid7Days } from "./WeeklyGrid7Days";
import { MyWeekBentoSummary } from "./MyWeekBentoSummary";
import { CourseModal } from "@/components/academic/CourseModal";
import { EventModal } from "@/components/calendar/EventModal";
import { createClient } from "@/lib/supabase/client";
import { fetchVisibleEvents } from "@/lib/events";

interface MyWeekClientProps {
  userId: string;
  initialCourses: Course[];
  initialEvaluations: Evaluation[];
  initialEvents: CalendarEvent[];
  members: GroupMember[];
}

export function MyWeekClient({
  userId,
  initialCourses,
  initialEvaluations,
  initialEvents,
  members,
}: MyWeekClientProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialAction = searchParams.get("action");

  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [evaluations, setEvaluations] =
    useState<Evaluation[]>(initialEvaluations);
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  const [eventModalOpen, setEventModalOpen] = useState(
    initialAction === "new-event" || initialAction === "new-reminder"
  );
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [defaultEventCategory, setDefaultEventCategory] =
    useState<EventCategory>(
      initialAction === "new-reminder" ? "reminder" : "personal"
    );

  const activeCount = courses.filter((c) => !c.isFinished).length;

  function handleEditCourse(course: Course) {
    setEditingCourse(course);
    setCourseModalOpen(true);
  }

  function handleAddCourse() {
    setEditingCourse(null);
    setCourseModalOpen(true);
  }

  function handleAddEvent(cat: EventCategory = "personal") {
    setEditingEvent(null);
    setDefaultEventCategory(cat);
    setEventModalOpen(true);
  }

  function handleEditEvent(ev: CalendarEvent) {
    setEditingEvent(ev);
    setEventModalOpen(true);
  }

  async function refreshEvents() {
    const supabase = createClient();
    const updated = await fetchVisibleEvents(supabase);
    setEvents(updated);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Mi Semana
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Grilla de 7 días (Lun–Dom) · {activeCount}{" "}
            {activeCount === 1 ? "ramo activo" : "ramos activos"} ·{" "}
            {events.length} {events.length === 1 ? "evento" : "eventos"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/academic"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
          >
            <GraduationCap className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Ramos y Notas</span>
          </Link>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => handleAddEvent("personal")}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
          >
            <CalendarPlus className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Nuevo Evento</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleAddCourse}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo Ramo</span>
          </motion.button>
        </div>
      </div>

      <MyWeekBentoSummary
        courses={courses}
        evaluations={evaluations}
        events={events}
      />

      <WeeklyGrid7Days
        courses={courses}
        evaluations={evaluations}
        events={events}
        onEditCourse={handleEditCourse}
        onEditEvent={handleEditEvent}
        onAddCourse={handleAddCourse}
        onAddEvent={() => handleAddEvent("personal")}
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

      <EventModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        userId={userId}
        members={members}
        editingEvent={editingEvent}
        defaultCategory={defaultEventCategory}
        onSaved={() => void refreshEvents()}
      />
    </div>
  );
}
