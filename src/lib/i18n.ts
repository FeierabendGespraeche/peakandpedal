import { settings, type Lang } from './settings';
import { de } from '../i18n/de';
import { en } from '../i18n/en';
import { fr } from '../i18n/fr';
import { it } from '../i18n/it';
import { es } from '../i18n/es';
import { pt } from '../i18n/pt';
import { nl } from '../i18n/nl';
import { pl } from '../i18n/pl';
import { cs } from '../i18n/cs';
import { sk } from '../i18n/sk';
import { sl } from '../i18n/sl';
import { hr } from '../i18n/hr';
import { hu } from '../i18n/hu';
import { tr } from '../i18n/tr';
import { da } from '../i18n/da';
import { sv } from '../i18n/sv';
import { nb } from '../i18n/nb';
import { fi } from '../i18n/fi';
import { mi } from '../i18n/mi';

export type Key = keyof typeof de;
/** Every language with its own name, in the order of the list in the settings, and the region used when the phone does not name one. */
export const LANGS = { de: ['Deutsch', 'de-AT'], en: ['English', 'en-GB'], fr: ['Français', 'fr-FR'], it: ['Italiano', 'it-IT'], es: ['Español', 'es-ES'], pt: ['Português', 'pt-PT'], nl: ['Nederlands', 'nl-NL'], pl: ['Polski', 'pl-PL'], cs: ['Čeština', 'cs-CZ'], sk: ['Slovenčina', 'sk-SK'], sl: ['Slovenščina', 'sl-SI'], hr: ['Hrvatski', 'hr-HR'], hu: ['Magyar', 'hu-HU'], tr: ['Türkçe', 'tr-TR'], da: ['Dansk', 'da-DK'], sv: ['Svenska', 'sv-SE'], nb: ['Norsk', 'nb-NO'], fi: ['Suomi', 'fi-FI'], mi: ['Te reo Māori', 'mi-NZ'] } as const satisfies Record<Lang, readonly [string, string]>;
const ALL: Record<Lang, Record<Key, string>> = { de, en, fr, it, es, pt, nl, pl, cs, sk, sl, hr, hu, tr, da, sv, nb, fi, mi };
/** Phones say `no`, `nb` or `nn` for Norwegian. */
const base = (tag: string) => { const b = tag.toLowerCase().split('-')[0]; return b === 'no' || b === 'nn' ? 'nb' : b; };
/** The chosen language, else the first one of the phone that we have, else English. */
export const lang = (): Lang => { const l = settings.value.lang; if (l !== 'auto') return l; if (typeof navigator === 'undefined') return 'de'; for (const n of navigator.languages?.length ? navigator.languages : [navigator.language ?? 'de']) if (base(n) in ALL) return base(n) as Lang; return 'en'; };
/** BCP 47 tag for dates, numbers and the voice. */
export const locale = () => { const l = lang(); if (l === 'mi' && !Intl.DateTimeFormat.supportedLocalesOf('mi').length) return 'en-NZ'; const n = typeof navigator === 'undefined' ? '' : navigator.language ?? ''; return base(n) === l && n.length > 2 ? n : LANGS[l][1]; };
export function t(key: Key | (string & {}), v?: Record<string, string | number>): string {
  let s = ALL[lang()][key as Key] ?? de[key as Key] ?? key; if (v) for (const k of Object.keys(v)) s = s.replaceAll(`{${k}}`, String(v[k])); return s;
}
/** What the phone reads aloud. No phone has a Māori voice, and an English one would make the turns impossible to follow. */
export const voice = () => lang() === 'mi' ? 'en-NZ' : locale();
export function spoken(key: Key | (string & {}), v?: Record<string, string | number>): string { if (lang() !== 'mi') return t(key, v); let s: string = en[key as Key] ?? key; if (v) for (const k of Object.keys(v)) s = s.replaceAll(`{${k}}`, String(v[k])); return s; }
export const plural = (n: number, one: Key, many: Key) => t(n === 1 ? one : many, { n: n.toLocaleString(locale()) });
/** Any error as a sentence a person can act on. */
export function explain(e: unknown): string { const m = (e as Error)?.message ?? ''; return m in de ? t(m) : t('err.unknown'); }
