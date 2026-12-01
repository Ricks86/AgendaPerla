import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashInviteCode, verifyInviteCode } from "@/lib/invite";

interface RegisterPayload {
  email?: string;
  password?: string;
  displayName?: string;
  inviteCode?: string;
}

export async function POST(request: Request) {
  let body: RegisterPayload;
  try {
    body = (await request.json()) as RegisterPayload;
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido al registrar usuario." },
      { status: 400 }
    );
  }

  try {
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const displayName = body.displayName?.trim() ?? "";
    const inviteCode = body.inviteCode?.trim() ?? "";

    if (!email || !password || !displayName || !inviteCode) {
      return NextResponse.json(
        { error: "Completa nombre, correo, contraseña y código de invitación." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    if (displayName.length < 2 || displayName.length > 40) {
      return NextResponse.json(
        { error: "El nombre debe tener entre 2 y 40 caracteres." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // 1. Obtener o inicializar group_settings
    const { data: existingSettings, error: settingsError } = await admin
      .from("group_settings")
      .select("id, invite_code_hash, max_members")
      .eq("id", 1)
      .maybeSingle();

    if (settingsError) {
      console.error("[register] settingsError:", settingsError);
      return NextResponse.json(
        {
          error: `No se pudo consultar la configuración del grupo (${settingsError.message}).`,
        },
        { status: 500 }
      );
    }

    let inviteCodeHash = existingSettings?.invite_code_hash ?? "";
    const maxMembers = existingSettings?.max_members ?? 15;

    if (!existingSettings || !inviteCodeHash) {
      const initialCode = process.env.INITIAL_INVITE_CODE?.trim();
      if (!initialCode) {
        return NextResponse.json(
          {
            error:
              "El grupo aún no tiene código maestro configurado (falta INITIAL_INVITE_CODE en el servidor).",
          },
          { status: 500 }
        );
      }

      inviteCodeHash = hashInviteCode(initialCode);
      const { error: upsertError } = await admin.from("group_settings").upsert(
        {
          id: 1,
          invite_code_hash: inviteCodeHash,
          max_members: maxMembers,
        },
        { onConflict: "id" }
      );

      if (upsertError) {
        console.error("[register] upsertError:", upsertError);
        return NextResponse.json(
          {
            error: `No se pudo inicializar el código maestro (${upsertError.message}).`,
          },
          { status: 500 }
        );
      }
    }

    // 2. Validar código maestro
    if (!verifyInviteCode(inviteCode, inviteCodeHash)) {
      return NextResponse.json(
        { error: "Código de invitación inválido." },
        { status: 403 }
      );
    }

    // 3. Verificar límite de miembros (count < max_members)
    const { count, error: countError } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true });

    if (countError) {
      return NextResponse.json(
        { error: "No se pudo verificar el cupo del grupo." },
        { status: 500 }
      );
    }

    const currentCount = count ?? 0;
    if (currentCount >= maxMembers) {
      return NextResponse.json(
        {
          error: `El grupo alcanzó su límite máximo de ${maxMembers} miembros.`,
        },
        { status: 403 }
      );
    }

    // 4. Crear usuario en Supabase Auth
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        display_name: displayName,
      },
    });

    if (authError || !authData.user) {
      const isDuplicate =
        authError?.message?.toLowerCase().includes("already") ||
        authError?.message?.toLowerCase().includes("registered");

      return NextResponse.json(
        {
          error: isDuplicate
            ? "Ya existe una cuenta registrada con ese correo."
            : authError?.message ?? "No se pudo crear la cuenta.",
        },
        { status: isDuplicate ? 409 : 400 }
      );
    }

    // 5. Determinar rol (admin si coincide INITIAL_ADMIN_EMAIL o es el primer miembro)
    const initialAdminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
    const role =
      currentCount === 0 || (initialAdminEmail && email === initialAdminEmail)
        ? "admin"
        : "member";

    // 6. Insertar perfil en public.profiles
    const { error: profileError } = await admin.from("profiles").insert({
      id: authData.user.id,
      display_name: displayName,
      email,
      role,
      theme_preference: "pastel-green",
      is_dark_mode: false,
      pin_enabled: false,
      email_notifications: true,
    });

    if (profileError) {
      // Rollback del usuario Auth para evitar cuentas huérfanas
      await admin.auth.admin.deleteUser(authData.user.id);
      return NextResponse.json(
        { error: "No se pudo crear el perfil del usuario." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, role }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    const message =
      err instanceof Error
        ? err.message
        : "Error interno al registrar usuario.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
