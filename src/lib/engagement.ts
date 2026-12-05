export interface EngagementMetrics {
  avgAttention?: number | null;
  avgGaze?: number | null;
  avgFace?: number | null;
}

/**
 * Single source of truth for participant engagement score (0-100).
 * Backend stores:
 *  - avgGaze      = MediaPipe Attention / Gaze focus
 *  - avgAttention = MediaPipe Posture / Presence
 *  - avgFace      = DeepProcess Facial AI classification
 */
export function computeParticipantEngagement(m: EngagementMetrics): number {
  const gaze = Number(m.avgGaze) || 0;
  const posture = Number(m.avgAttention) || 0;
  const face = Number(m.avgFace) || 0;

  if (face > 0) {
    return Math.round(0.4 * face + 0.3 * gaze + 0.3 * posture);
  }
  return Math.round(0.5 * gaze + 0.5 * posture);
}

export function computeMeetingEngagement(participants?: EngagementMetrics[] | null): number {
  if (!participants || participants.length === 0) return 0;
  const total = participants.reduce(
    (sum, p) => sum + computeParticipantEngagement(p),
    0
  );
  return Math.round(total / participants.length);
}

/**
 * Safely parses epoch-ms strings ("1735123456789"), ISO date strings, numbers, or Date objects.
 */
export function parseTimestamp(raw: string | number | Date | null | undefined): number {
  if (raw instanceof Date) return raw.getTime();
  if (typeof raw === "number") return raw;
  if (!raw) return NaN;
  const str = String(raw).trim();
  if (!str) return NaN;
  const asNum = Number(str);
  if (!Number.isNaN(asNum) && /^\d+$/.test(str)) {
    return asNum;
  }
  return new Date(str).getTime();
}

export function formatDurationSeconds(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds || 0));
  if (safe < 60) return `${safe}s`;
  const totalMins = Math.floor(safe / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}
