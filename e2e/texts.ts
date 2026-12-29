import { readFileSync } from 'node:fs';
export const CODES = ['de', 'en', 'fr', 'it', 'es', 'pt', 'nl', 'pl', 'cs', 'sk', 'sl', 'hr', 'hu', 'tr', 'da', 'sv', 'nb', 'fi', 'mi'] as const;
/** The app's own texts, so the tests press the buttons people see. */
export const TEXTS = Object.fromEntries(CODES.map((l) => [l, Object.fromEntries([...readFileSync(new URL(`../src/i18n/${l}.ts`, import.meta.url), 'utf8').matchAll(/(?:'([\w.]+)'|\b(\w+)): '((?:[^'\\]|\\.)*)'/g)].map((m) => [m[1] ?? m[2], m[3].replace(/\\(.)/g, '$1')]))])) as Record<(typeof CODES)[number], Record<string, string>>;
