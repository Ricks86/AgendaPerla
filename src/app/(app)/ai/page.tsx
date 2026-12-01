import { Sparkles } from "lucide-react";
import { PlaceholderView } from "@/components/ui/PlaceholderView";

export default function AiAssistantPage() {
  return (
    <PlaceholderView
      title="Asistente IA"
      subtitle="Crea eventos, juntadas o recordatorios desde lenguaje natural."
      sprintLabel="Sprint 6 · Próximamente"
      icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
      highlights={[
        "Parseo estructurado con Google Gemini API",
        "Tarjeta de confirmación editable antes de guardar",
        "Sugerencia automática de invitados y horarios",
      ]}
    />
  );
}
