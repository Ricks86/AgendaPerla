import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fetchAcademicData } from "@/lib/academic";
import { AcademicClient } from "@/components/academic/AcademicClient";

async function AcademicLoader() {
  await connection();
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { courses, evaluations } = await fetchAcademicData(supabase, user.id);

  return (
    <AcademicClient
      userId={user.id}
      initialCourses={courses}
      initialEvaluations={evaluations}
    />
  );
}

export default function AcademicPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-48 animate-pulse rounded-xl bg-subtle" />
          <div className="theme-surface h-64 animate-pulse p-6" />
        </div>
      }
    >
      <AcademicLoader />
    </Suspense>
  );
}
