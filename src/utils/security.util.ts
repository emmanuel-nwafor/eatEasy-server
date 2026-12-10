/**
 * Safely escapes regular expression metacharacters to prevent ReDoS (Regular Expression Denial of Service)
 */
export function escapeRegex(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
