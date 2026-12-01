import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateMasterInviteCode, hashInviteCode } from "@/lib/invite";

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const admin = createAdminClient();

    // Verificar rol admin en profiles
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || profile?.role !== "admin") {
      return NextResponse.json(
        { error: "Solo el administrador puede regenerar el código maestro." },
        { status: 403 }
      );
    }

    const newCode = generateMasterInviteCode();
    const newHash = hashInviteCode(newCode);

    const { error: updateError } = await admin.from("group_settings").upsert(
      {
        id: 1,
        invite_code_hash: newHash,
        max_members: 15,
      },
      { onConflict: "id" }
    );

    if (updateError) {
      return NextResponse.json(
        { error: "No se pudo actualizar el código maestro." },
        { status: 500 }
      );
    }

    return NextResponse.json({ inviteCode: newCode }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Error inesperado al regenerar el código maestro." },
      { status: 500 }
    );
  }
}
