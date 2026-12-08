import { migrateAndValidate, type SaveEnvelope, type ValidationResult } from './envelope';

/** Plain JSON export so a farm can move between localhost and the published site, or be backed up. */
export function exportSave(env: SaveEnvelope, compact = false): string {
  return JSON.stringify({ format: 'sunny-acres-farm', ...env }, null, compact ? 0 : 2);
}

export function parseImport(text: string): ValidationResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    return { ok: false, error: "That isn't a farm save. Copy the whole farm code and try again." };
  }
  if (typeof raw === 'object' && raw !== null && 'format' in raw) {
    const { format, ...rest } = raw as Record<string, unknown>;
    if (format !== 'sunny-acres-farm') return { ok: false, error: 'That file is not a farm save.' };
    raw = rest;
  }
  return migrateAndValidate(raw);
}
