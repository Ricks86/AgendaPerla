import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fetchAcademicData } from "@/lib/academic";
import { fetchGroupMembers, fetchVisibleEvents } from "@/lib/events";
import { MyWeekClient } from "@/components/calendar/MyWeekClient";

async function MyWeekLoader() {
  await connection();
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ courses, evaluations }, events, members] = await Promise.all([
    fetchAcademicData(supabase, user.id),
    fetchVisibleEvents(supabase),
    fetchGroupMembers(supabase),
  ]);

  return (
    <MyWeekClient
      userId={user.id}
      initialCourses={courses}
      initialEvaluations={evaluations}
      initialEvents={events}
      members={members}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-48 animate-pulse rounded-xl bg-subtle" />
          <div className="theme-surface h-96 animate-pulse p-6" />
        </div>
      }
    >
      <MyWeekLoader />
    </Suspense>
  );
}
