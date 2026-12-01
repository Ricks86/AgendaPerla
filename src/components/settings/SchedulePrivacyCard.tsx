"use client";

import React, { useState } from "react";
import { Shield, Eye, EyeOff, Users, Trash2, Plus, Loader2 } from "lucide-react";
import type {
  GroupMember,
  ScheduleAccessLevel,
  SchedulePermission,
} from "@/types";
import { createClient } from "@/lib/supabase/client";

interface SchedulePrivacyCardProps {
  userId: string;
  members: GroupMember[];
  initialPermissions: SchedulePermission[];
}

export const SchedulePrivacyCard: React.FC<SchedulePrivacyCardProps> = ({
  userId,
  members,
  initialPermissions,
}) => {
  const [permissions, setPermissions] =
    useState<SchedulePermission[]>(initialPermissions);
  const [selectedFriendId, setSelectedFriendId] = useState("");
  const [selectedFriendLevel, setSelectedFriendLevel] =
    useState<ScheduleAccessLevel>("busy_only");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const otherMembers = members.filter((m) => m.id !== userId);
  const groupPerm = permissions.find((p) => p.viewerId === null);
  const specificPerms = permissions.filter((p) => p.viewerId !== null);

  const groupMode: "private" | ScheduleAccessLevel = groupPerm
    ? groupPerm.accessLevel
    : "private";

  async function handleSetGroupMode(nextMode: "private" | ScheduleAccessLevel) {
    setSaving(true);
    setFeedback(null);
    try {
      const supabase = createClient();

      if (nextMode === "private") {
        if (groupPerm) {
          await supabase
            .from("schedule_permissions")
            .delete()
            .eq("id", groupPerm.id);
          setPermissions((prev) => prev.filter((p) => p.id !== groupPerm.id));
        }
        setFeedback("Tu horario ahora es privado para el grupo general.");
        return;
      }

      if (groupPerm) {
        const { error } = await supabase
          .from("schedule_permissions")
          .update({ access_level: nextMode })
          .eq("id", groupPerm.id);
        if (!error) {
          setPermissions((prev) =>
            prev.map((p) =>
              p.id === groupPerm.id ? { ...p, accessLevel: nextMode } : p
            )
          );
          setFeedback("Permiso grupal actualizado.");
        }
      } else {
        const { data, error } = await supabase
          .from("schedule_permissions")
          .insert({
            owner_id: userId,
            viewer_id: null,
            access_level: nextMode,
          })
          .select("id, owner_id, viewer_id, access_level")
          .single();

        if (!error && data) {
          setPermissions((prev) => [
            ...prev,
            {
              id: data.id,
              ownerId: data.owner_id,
              viewerId: data.viewer_id,
              accessLevel: data.access_level as ScheduleAccessLevel,
            },
          ]);
          setFeedback("Permiso grupal guardado.");
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAddOrUpdateFriendPerm(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFriendId) return;

    setSaving(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const existing = specificPerms.find(
        (p) => p.viewerId === selectedFriendId
      );

      if (existing) {
        const { error } = await supabase
          .from("schedule_permissions")
          .update({ access_level: selectedFriendLevel })
          .eq("id", existing.id);
        if (!error) {
          setPermissions((prev) =>
            prev.map((p) =>
              p.id === existing.id
                ? { ...p, accessLevel: selectedFriendLevel }
                : p
            )
          );
        }
      } else {
        const { data, error } = await supabase
          .from("schedule_permissions")
          .insert({
            owner_id: userId,
            viewer_id: selectedFriendId,
            access_level: selectedFriendLevel,
          })
          .select("id, owner_id, viewer_id, access_level")
          .single();

        if (!error && data) {
          setPermissions((prev) => [
            ...prev,
            {
              id: data.id,
              ownerId: data.owner_id,
              viewerId: data.viewer_id,
              accessLevel: data.access_level as ScheduleAccessLevel,
            },
          ]);
        }
      }
      setSelectedFriendId("");
      setFeedback("Permiso por amigo actualizado.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemovePermission(permId: string) {
    setSaving(true);
    try {
      const supabase = createClient();
      await supabase.from("schedule_permissions").delete().eq("id", permId);
      setPermissions((prev) => prev.filter((p) => p.id !== permId));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="theme-surface space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-primary">
              Privacidad de mi Horario
            </h2>
            <p className="text-xs text-secondary">
              {feedback ??
                "Elige quién puede ver tu horario y con qué nivel de detalle."}
            </p>
          </div>
        </div>
        {saving && (
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
        )}
      </div>

      {/* Regla general para todo el grupo */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-muted">
          Visibilidad para todo el grupo
        </span>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSetGroupMode("private")}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
              groupMode === "private"
                ? "border-border-strong bg-accent/15 text-primary"
                : "border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle"
            }`}
          >
            <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold">Privado (Nadie)</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Solo tú ves tus ramos y horas ocupadas.
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSetGroupMode("busy_only")}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
              groupMode === "busy_only"
                ? "border-border-strong bg-accent/15 text-primary"
                : "border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle"
            }`}
          >
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold">Solo disponibilidad</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Muestra bloques como &ldquo;Ocupado&rdquo; sin nombres.
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSetGroupMode("full_detail")}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
              groupMode === "full_detail"
                ? "border-border-strong bg-accent/15 text-primary"
                : "border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle"
            }`}
          >
            <Eye className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold">Detalle completo</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Todo el grupo ve nombres de ramos y salas.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Permisos específicos por amigo */}
      <div className="space-y-3 border-t border-border-subtle pt-4">
        <span className="block text-xs font-semibold uppercase tracking-wider text-muted">
          Permisos para amigos específicos (Sobrescriben la regla grupal)
        </span>

        {otherMembers.length > 0 && (
          <form
            onSubmit={handleAddOrUpdateFriendPerm}
            className="flex flex-wrap items-center gap-2"
          >
            <select
              value={selectedFriendId}
              onChange={(e) => setSelectedFriendId(e.target.value)}
              aria-label="Seleccionar amigo"
              className="min-h-[40px] flex-1 rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs font-medium text-primary"
            >
              <option value="">Selecciona un amigo...</option>
              {otherMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name} ({m.email})
                </option>
              ))}
            </select>

            <select
              value={selectedFriendLevel}
              onChange={(e) =>
                setSelectedFriendLevel(e.target.value as ScheduleAccessLevel)
              }
              aria-label="Nivel de detalle"
              className="min-h-[40px] rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs font-medium text-primary"
            >
              <option value="busy_only">Solo disponibilidad (Ocupado)</option>
              <option value="full_detail">Detalle completo</option>
            </select>

            <button
              type="submit"
              disabled={saving || !selectedFriendId}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-contrast disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guardar</span>
            </button>
          </form>
        )}

        {specificPerms.length > 0 && (
          <div className="space-y-2">
            {specificPerms.map((perm) => {
              const member = members.find((m) => m.id === perm.viewerId);
              return (
                <div
                  key={perm.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-bold text-primary">
                      {member?.display_name ?? "Usuario"}
                    </p>
                    <p className="text-[11px] text-muted">
                      {perm.accessLevel === "full_detail"
                        ? "Detalle completo"
                        : "Solo disponibilidad (Ocupado/Libre)"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRemovePermission(perm.id)}
                    aria-label="Quitar permiso"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
