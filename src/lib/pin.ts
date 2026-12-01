const PIN_DOMAIN_SALT = "agendaperla-pin-v1";

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export async function hashPin(pin: string, userId: string): Promise<string> {
  if (!isValidPinFormat(pin)) {
    throw new Error("El PIN debe tener exactamente 4 dígitos numéricos.");
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(`${PIN_DOMAIN_SALT}:${userId}:${pin}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyPin(
  pin: string,
  userId: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash || !isValidPinFormat(pin)) return false;
  const candidate = await hashPin(pin, userId);
  if (candidate.length !== storedHash.length) return false;

  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}
