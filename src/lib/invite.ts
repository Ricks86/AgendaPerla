import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const INVITE_DOMAIN_SALT = "agendaperla-invite-v1";

export function normalizeInviteCode(code: string): string {
  return code.trim().toUpperCase();
}

export function hashInviteCode(code: string): string {
  const normalized = normalizeInviteCode(code);
  return createHash("sha256")
    .update(`${INVITE_DOMAIN_SALT}:${normalized}`)
    .digest("hex");
}

export function verifyInviteCode(inputCode: string, storedHash: string): boolean {
  if (!storedHash || !inputCode.trim()) return false;
  const candidateHex = hashInviteCode(inputCode);
  const a = Buffer.from(candidateHex, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

export function generateMasterInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let part1 = "";
  let part2 = "";
  for (let i = 0; i < 4; i++) {
    part1 += alphabet[bytes[i] % alphabet.length];
    part2 += alphabet[bytes[i + 4] % alphabet.length];
  }
  return `PERLA-${part1}-${part2}`;
}
