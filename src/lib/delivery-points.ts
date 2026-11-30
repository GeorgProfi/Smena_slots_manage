export type DeliveryPoint = {
  id: string;
  name: string;
  address: string;
  created_at?: string;
  updated_at?: string;
};

/** @deprecated Legacy JSON in organization_settings; use delivery_points table */
export function parseDeliveryPointsSetting(raw: string | undefined | null): string[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map((s) => String(s).trim()).filter(Boolean);
    }
  } catch {
    // legacy: plain text
  }
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** @deprecated Legacy JSON in organization_settings */
export function serializeDeliveryPoints(points: string[]): string {
  return JSON.stringify(points.map((p) => p.trim()).filter(Boolean));
}