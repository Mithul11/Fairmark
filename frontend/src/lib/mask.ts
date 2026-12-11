const last4 = (s: string) => 'X'.repeat(s.length - 4) + s.slice(-4);

/**
 * Masks PAN and long digit runs (Aadhaar, card and account numbers) before text leaves the browser.
 * Defence in depth only: the backend must mask at ingestion too.
 * Any run of 9 or more digits is masked, so phone numbers and UTRs are as well.
 */
export function maskNumbers(text: string): string {
  return text
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, (m) => last4(m.toUpperCase()))
    .replace(/\b\d{4}[ -]\d{4}[ -]\d{4}(?:[ -]\d{1,7})?\b/g, (m) => last4(m.replace(/[ -]/g, '')))
    .replace(/\d{9,}/g, last4);
}
