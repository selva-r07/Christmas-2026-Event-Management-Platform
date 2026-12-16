/**
 * Department register number format: YY-PDS-NNN
 *
 *   26   -> year of admission (2 digits)
 *   PDS  -> Postgraduate, Data Science
 *   017  -> student roll number (exactly 3 digits)
 *
 * Canonical stored form: "26-PDS-017".
 */

export const REG_NO_PATTERN = /^\d{2}-PDS-\d{3}$/;
export const REG_NO_EXAMPLE = '26-PDS-017';
export const REG_NO_RULE = 'YY-PDS-NNN (e.g. 26-PDS-017)';
export const REG_NO_ERROR =
  'Registration number must be in the format 26-PDS-017: 2-digit year, PDS (PG Data Science), and a 3-digit roll number.';

/** Uppercases, strips separators and re-applies the canonical hyphens. */
export function normalizeRegNo(raw: string): string {
  const compact = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const match = /^(\d{2})PDS(\d{3})$/.exec(compact);
  return match ? `${match[1]}-PDS-${match[2]}` : compact;
}

export function isValidRegNo(value: string): boolean {
  return REG_NO_PATTERN.test(String(value ?? '').trim().toUpperCase());
}

/**
 * Read-only display form: legacy compact values ("25PDS001") render as the
 * canonical "25-PDS-001". Anything unrecognised is returned trimmed/uppercased
 * untouched so imported or historic data is never mangled on screen.
 */
export function displayRegNo(raw: string): string {
  const value = String(raw ?? '').trim().toUpperCase();
  const canonical = normalizeRegNo(value);
  return REG_NO_PATTERN.test(canonical) ? canonical : value;
}

/** Progressive mask for the controlled input: 26 -> 26-P -> 26-PDS-017. */
export function formatRegNoInput(raw: string): string {
  const compact = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  if (compact.length <= 2) return compact;
  if (compact.length <= 5) return `${compact.slice(0, 2)}-${compact.slice(2)}`;
  return `${compact.slice(0, 2)}-${compact.slice(2, 5)}-${compact.slice(5)}`;
}

/** Loose search key: "26-PDS-017" and "26pds017" both match "pds017". */
export function regNoSearchKey(value: string): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function regNoMatches(regNo: string, query: string): boolean {
  const q = regNoSearchKey(query);
  if (!q) return true;
  return regNoSearchKey(regNo).includes(q);
}

/** Default college email local-part: 26-PDS-017 -> 26pds017. */
export function regNoEmailLocalPart(value: string): string {
  return normalizeRegNo(value).replace(/-/g, '').toLowerCase();
}
