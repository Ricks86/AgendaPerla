export type NotificationType =
  | "invite"
  | "poll_created"
  | "poll_confirmed"
  | "reminder";

export interface EmailRecipient {
  email: string;
  name: string;
}

export interface BrevoSendResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapEmailLayout(params: {
  badge: string;
  title: string;
  intro: string;
  detailsHtml: string;
  ctaLabel: string;
  ctaUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#f3faf6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f291e;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background-color:#ffffff;border:1px solid #d1e7db;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:20px 24px;background-color:#10b981;color:#ffffff;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">
                AgendaPerla · ${escapeHtml(params.badge)}
              </div>
              <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;font-weight:700;">
                ${escapeHtml(params.title)}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#3b5d4e;">
                ${escapeHtml(params.intro)}
              </p>
              <div style="background-color:#f3faf6;border:1px solid #d1e7db;border-radius:12px;padding:14px 16px;margin-bottom:20px;font-size:13px;line-height:1.6;color:#0f291e;">
                ${params.detailsHtml}
              </div>
              <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background-color:#10b981;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:11px 20px;border-radius:10px;">
                ${escapeHtml(params.ctaLabel)}
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px;border-top:1px solid #e6f4ec;font-size:11px;color:#648275;">
              Puedes ajustar tus preferencias de correo en Ajustes dentro de AgendaPerla.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildInviteEmail(params: {
  title: string;
  organizerName: string;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  location: string;
  description: string;
  appUrl: string;
}): { subject: string; htmlContent: string } {
  const timeStr = params.endTime
    ? `${params.startTime} – ${params.endTime}`
    : params.startTime;

  const detailsHtml = [
    `<div><strong>Organiza:</strong> ${escapeHtml(params.organizerName)}</div>`,
    `<div><strong>Fecha:</strong> ${escapeHtml(params.eventDate)}</div>`,
    `<div><strong>Hora:</strong> ${escapeHtml(timeStr)}</div>`,
    params.location
      ? `<div><strong>Lugar:</strong> ${escapeHtml(params.location)}</div>`
      : "",
    params.description
      ? `<div style="margin-top:8px;">${escapeHtml(params.description)}</div>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  return {
    subject: `Invitación: ${params.title} (${params.eventDate})`,
    htmlContent: wrapEmailLayout({
      badge: "Nueva Juntada / Evento",
      title: params.title,
      intro: `${params.organizerName} te invitó a un evento en AgendaPerla. Confirma tu asistencia desde el grupo.`,
      detailsHtml,
      ctaLabel: "Ver y confirmar en AgendaPerla",
      ctaUrl: `${params.appUrl}/group`,
    }),
  };
}

export function buildPollCreatedEmail(params: {
  title: string;
  organizerName: string;
  location: string;
  options: { proposedDate: string; startTime: string; endTime: string | null }[];
  appUrl: string;
}): { subject: string; htmlContent: string } {
  const optionsHtml = params.options
    .map((o) => {
      const t = o.endTime ? `${o.startTime}–${o.endTime}` : o.startTime;
      return `<li>${escapeHtml(o.proposedDate)} · ${escapeHtml(t)}</li>`;
    })
    .join("");

  const detailsHtml = `
    <div><strong>Organiza:</strong> ${escapeHtml(params.organizerName)}</div>
    ${params.location ? `<div><strong>Lugar:</strong> ${escapeHtml(params.location)}</div>` : ""}
    <div style="margin-top:8px;"><strong>Opciones propuestas:</strong></div>
    <ul style="margin:6px 0 0;padding-left:18px;">${optionsHtml}</ul>
  `;

  return {
    subject: `Votación abierta: ${params.title}`,
    htmlContent: wrapEmailLayout({
      badge: "Votación de Fecha",
      title: params.title,
      intro: `${params.organizerName} abrió una votación para coordinar fecha. Marca qué horarios te sirven.`,
      detailsHtml,
      ctaLabel: "Votar fecha en AgendaPerla",
      ctaUrl: `${params.appUrl}/group`,
    }),
  };
}

export function buildPollConfirmedEmail(params: {
  title: string;
  organizerName: string;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  location: string;
  appUrl: string;
}): { subject: string; htmlContent: string } {
  const timeStr = params.endTime
    ? `${params.startTime} – ${params.endTime}`
    : params.startTime;

  const detailsHtml = [
    `<div><strong>Fecha definitiva:</strong> ${escapeHtml(params.eventDate)}</div>`,
    `<div><strong>Hora:</strong> ${escapeHtml(timeStr)}</div>`,
    params.location
      ? `<div><strong>Lugar:</strong> ${escapeHtml(params.location)}</div>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  return {
    subject: `Fecha confirmada: ${params.title} (${params.eventDate})`,
    htmlContent: wrapEmailLayout({
      badge: "Fecha Confirmada",
      title: params.title,
      intro: `${params.organizerName} cerró la votación y confirmó la fecha definitiva.`,
      detailsHtml,
      ctaLabel: "Ver en Mi Semana",
      ctaUrl: `${params.appUrl}/`,
    }),
  };
}

export function buildReminderEmail(params: {
  title: string;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  location: string;
  description: string;
  minutesBefore: number;
  appUrl: string;
}): { subject: string; htmlContent: string } {
  const timeStr = params.endTime
    ? `${params.startTime} – ${params.endTime}`
    : params.startTime;
  const leadLabel =
    params.minutesBefore >= 60
      ? `en ~${Math.round(params.minutesBefore / 60)} hora(s)`
      : `en ~${params.minutesBefore} minutos`;

  const detailsHtml = [
    `<div><strong>Fecha:</strong> ${escapeHtml(params.eventDate)}</div>`,
    `<div><strong>Hora:</strong> ${escapeHtml(timeStr)}</div>`,
    params.location
      ? `<div><strong>Lugar:</strong> ${escapeHtml(params.location)}</div>`
      : "",
    params.description
      ? `<div style="margin-top:8px;">${escapeHtml(params.description)}</div>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  return {
    subject: `Recordatorio (${leadLabel}): ${params.title}`,
    htmlContent: wrapEmailLayout({
      badge: "Recordatorio Próximo",
      title: params.title,
      intro: `Tienes un evento/recordatorio programado ${leadLabel}.`,
      detailsHtml,
      ctaLabel: "Abrir AgendaPerla",
      ctaUrl: `${params.appUrl}/`,
    }),
  };
}

export async function sendBrevoEmail(params: {
  to: EmailRecipient;
  subject: string;
  htmlContent: string;
}): Promise<BrevoSendResult> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "AgendaPerla";

  if (!apiKey || !senderEmail) {
    return {
      ok: false,
      skipped: true,
      error: "Faltan BREVO_API_KEY o BREVO_SENDER_EMAIL en el servidor.",
    };
  }

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: params.to.email, name: params.to.name }],
        subject: params.subject,
        htmlContent: params.htmlContent,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        ok: false,
        error: `Brevo HTTP ${res.status}: ${errText.slice(0, 200)}`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red con Brevo.",
    };
  }
}
