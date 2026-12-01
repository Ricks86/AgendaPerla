import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile } from "@/types";
import { SettingsClient } from "@/components/settings/SettingsClient";
import {
  fetchGroupMembers,
  fetchMySchedulePermissions,
} from "@/lib/events";

async function SettingsLoader() {
  await connection();
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, members, permissions] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    fetchGroupMembers(supabase),
    fetchMySchedulePermissions(supabase, user.id),
  ]);

  if (!profile) {
    redirect("/login");
  }

  return (
    <SettingsClient
      initialProfile={profile as Profile}
      members={members}
      initialSchedulePermissions={permissions}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded-xl bg-subtle" />
          <div className="theme-surface h-72 animate-pulse p-6" />
        </div>
      }
    >
      <SettingsLoader />
    </Suspense>
  );
}
