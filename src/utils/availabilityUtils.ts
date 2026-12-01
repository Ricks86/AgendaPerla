import type {
  AvailabilityCrossResult,
  AvailabilityCrossSlot,
  AvailabilityRecommendation,
  PreferenceLevel,
} from "@/types";
import { DAYS_OF_WEEK, minutesToTime, timeToMinutes } from "@/utils/timeUtils";

export const CROSS_START_HOUR = 8;
export const CROSS_END_HOUR = 22;

export interface Interval {
  start: number;
  end: number;
}

export interface UserPrefInterval {
  dayOfWeek: number;
  startMin: number;
  endMin: number;
  level: PreferenceLevel;
}

export function mergeBusyIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const prev = merged[merged.length - 1];
    if (current.start <= prev.end) {
      prev.end = Math.max(prev.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

function addDaysToIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function computeGroupAvailabilityMatrix(params: {
  participantIds: string[];
  weekStart: string;
  busyByUser: Record<string, Record<number, Interval[]>>;
  prefsByUser: Record<string, UserPrefInterval[]>;
}): AvailabilityCrossResult {
  const { participantIds, weekStart, busyByUser, prefsByUser } = params;
  const totalSelected = participantIds.length;
  const slots: AvailabilityCrossSlot[] = [];

  for (let day = 1; day <= 7; day++) {
    const dateStr = addDaysToIso(weekStart, day - 1);

    for (let hour = CROSS_START_HOUR; hour <= CROSS_END_HOUR; hour++) {
      const slotInterval: Interval = {
        start: hour * 60,
        end: (hour + 1) * 60,
      };

      let busyCount = 0;
      let preferredCount = 0;
      let possibleCount = 0;

      for (const uid of participantIds) {
        const userBusy = busyByUser[uid]?.[day] ?? [];
        const isBusy = userBusy.some((b) => intervalsOverlap(b, slotInterval));
        if (isBusy) {
          busyCount++;
          continue;
        }

        const userPrefs = (prefsByUser[uid] ?? []).filter(
          (p) =>
            p.dayOfWeek === day &&
            intervalsOverlap({ start: p.startMin, end: p.endMin }, slotInterval)
        );

        if (userPrefs.some((p) => p.level === "preferred")) {
          preferredCount++;
        } else if (userPrefs.some((p) => p.level === "possible")) {
          possibleCount++;
        }
      }

      slots.push({
        dayOfWeek: day,
        dateStr,
        hour,
        startTime: minutesToTime(slotInterval.start),
        endTime: minutesToTime(slotInterval.end),
        availableCount: Math.max(0, totalSelected - busyCount),
        preferredCount,
        possibleCount,
        busyCount,
        totalSelected,
      });
    }
  }

  const recommendations = buildTopRecommendations(slots, totalSelected);

  return {
    weekStart,
    totalSelected,
    slots,
    recommendations,
  };
}

function buildTopRecommendations(
  slots: AvailabilityCrossSlot[],
  totalSelected: number
): AvailabilityRecommendation[] {
  if (totalSelected === 0) return [];

  const maxAvail = Math.max(...slots.map((s) => s.availableCount), 0);
  if (maxAvail === 0) return [];

  // Agrupar bloques contiguos de al menos max(1, ceil(maxAvail * 0.85)) disponibles
  const threshold = Math.max(1, Math.ceil(maxAvail * 0.85));
  const candidates: AvailabilityRecommendation[] = [];

  for (let day = 1; day <= 7; day++) {
    const daySlots = slots
      .filter((s) => s.dayOfWeek === day)
      .sort((a, b) => a.hour - b.hour);
    const dayName =
      DAYS_OF_WEEK.find((d) => d.day === day)?.name ?? `Día ${day}`;

    let run: AvailabilityCrossSlot[] = [];

    const flushRun = () => {
      if (run.length === 0) return;
      const first = run[0];
      const last = run[run.length - 1];
      const minAvail = Math.min(...run.map((r) => r.availableCount));
      const avgPref =
        run.reduce((sum, r) => sum + r.preferredCount, 0) / run.length;
      // Preferir ventanas de 2 a 4 horas
      const durationBonus = Math.min(run.length, 4) * 0.35;
      const score = minAvail * 3 + avgPref * 1.5 + durationBonus;

      candidates.push({
        id: `rec-${day}-${first.hour}-${last.hour}`,
        dayOfWeek: day,
        dayName,
        dateStr: first.dateStr,
        startTime: first.startTime,
        endTime: last.endTime,
        availableCount: minAvail,
        preferredCount: Math.round(avgPref),
        totalSelected,
        score,
      });
      run = [];
    };

    for (const slot of daySlots) {
      if (slot.availableCount >= threshold) {
        if (run.length > 0 && run[run.length - 1].hour + 1 !== slot.hour) {
          flushRun();
        }
        run.push(slot);
        // Cortar ventanas muy largas en bloques de máximo 4 horas
        if (run.length >= 4) {
          flushRun();
        }
      } else {
        flushRun();
      }
    }
    flushRun();
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function parseTimeMinutes(timeStr: string): number {
  return timeToMinutes(timeStr.slice(0, 5));
}
