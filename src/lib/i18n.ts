import { settings } from './settings';
import { de } from '../i18n/de';
import { en } from '../i18n/en';

export type Key = keyof typeof de;
export const lang = (): 'de' | 'en' => { const l = settings.value.lang; if (l !== 'auto') return l; const n = typeof navigator === 'undefined' ? 'de' : navigator.language ?? 'de'; return n.toLowerCase().startsWith('de') ? 'de' : 'en'; };
/** BCP 47 tag for dates, numbers and the voice. */
export const locale = () => { const l = lang(), n = typeof navigator === 'undefined' ? '' : navigator.language ?? ''; return n.toLowerCase().startsWith(l) && n.length > 2 ? n : l === 'de' ? 'de-AT' : 'en-GB'; };
export function t(key: Key | (string & {}), v?: Record<string, string | number>): string {
  let s = (lang() === 'de' ? de : en)[key as Key] ?? de[key as Key] ?? key; if (v) for (const k of Object.keys(v)) s = s.replaceAll(`{${k}}`, String(v[k])); return s;
}
export const plural = (n: number, one: Key, many: Key) => t(n === 1 ? one : many, { n: n.toLocaleString(locale()) });
/** Any error as a sentence a person can act on. */
export function explain(e: unknown): string { const m = (e as Error)?.message ?? ''; return m in de ? t(m) : t('err.unknown'); }
