import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fetchGroupMembers } from "@/lib/events";
import { AiClient } from "@/components/ai/AiClient";

async function AiLoader() {
  await connection();
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const members = await fetchGroupMembers(supabase);
  return <AiClient userId={user.id} members={members} />;
}

export default function AiAssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-48 animate-pulse rounded-xl bg-subtle" />
          <div className="theme-surface h-48 animate-pulse p-6" />
        </div>
      }
    >
      <AiLoader />
    </Suspense>
  );
}
