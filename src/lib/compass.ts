import { lang } from './i18n';
import type { Lang } from './settings';

/** N, NE, E … NW in each language's own letters. It matters: a Czech, Slovak, Slovenian or Croatian S means north, a Finnish E means south. */
const LATIN = 'N NE E SE S SO O NO', NORDIC = 'N NØ Ø SØ S SV V NV', SLAVIC = 'S SV V JV J JZ Z SZ', ORDER = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const SIDES: Record<Lang, string> = { de: 'N NO O SO S SW W NW', en: 'N NE E SE S SW W NW', fr: LATIN, it: LATIN, es: LATIN, pt: LATIN, nl: 'N NO O ZO Z ZW W NW', pl: 'N NE E SE S SW W NW', cs: SLAVIC, sk: SLAVIC, sl: SLAVIC, hr: 'S SI I JI J JZ Z SZ', hu: 'É ÉK K DK D DNy Ny ÉNy', tr: 'K KD D GD G GB B KB', da: NORDIC, sv: 'N NO O SO S SV V NV', nb: NORDIC, fi: 'P KO I KA E LO L LU', mi: 'N NE E SE S SW W NW' };
export const side = (a: string, l: Lang = lang()) => SIDES[l].split(' ')[ORDER.indexOf(a)] ?? a;
