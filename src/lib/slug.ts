import { customAlphabet } from 'nanoid';

// No look-alike characters (0/O, 1/l) so short links are easy to read off a flyer.
export const newSlug = customAlphabet('23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', 7);

/** Readable short names: lowercase letters, numbers and hyphens, 2 to 40 characters. */
export const ALIAS_RE = /^[a-z0-9][a-z0-9-]{0,38}[a-z0-9]$/;

/** Tidy what someone typed into a short name: "Bold Tee" becomes "bold-tee". */
export function tidyAlias(v: unknown): string {
  return String(v ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
}

/** Why a short name can't be used, or null when it's fine. An empty name means "use the random link". */
export function aliasProblem(alias: string): string | null {
  if (!alias) return null;
  if (alias.length < 2) return 'Short names need at least 2 characters.';
  if (!ALIAS_RE.test(alias)) return 'Use letters, numbers and hyphens only.';
  return null;
}
