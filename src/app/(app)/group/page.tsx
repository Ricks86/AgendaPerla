import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  fetchFriendsWhoSharedSchedule,
  fetchGroupMembers,
  fetchMyAvailabilityPreferences,
  fetchVisibleEvents,
} from "@/lib/events";
import { GroupClient } from "@/components/group/GroupClient";

async function GroupLoader() {
  await connection();
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [events, members, sharedFriends, preferences] = await Promise.all([
    fetchVisibleEvents(supabase),
    fetchGroupMembers(supabase),
    fetchFriendsWhoSharedSchedule(supabase, user.id),
    fetchMyAvailabilityPreferences(supabase, user.id),
  ]);

  return (
    <GroupClient
      userId={user.id}
      initialEvents={events}
      members={members}
      sharedFriends={sharedFriends}
      initialPreferences={preferences}
    />
  );
}

export default function GroupPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-xl bg-subtle" />
          <div className="theme-surface h-64 animate-pulse p-6" />
        </div>
      }
    >
      <GroupLoader />
    </Suspense>
  );
}
