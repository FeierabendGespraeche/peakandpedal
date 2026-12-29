import who from '../../rechtliches.json';

/** Fills the publisher's details into the legal texts. One file, used by the app, the website and the store pages. */
/** The street is optional: a private, non-commercial site has to name its owner and the town only (§ 25 Abs. 5 MedienG). */
export const complete = [who.name, who.ort, who.email].every((x) => x.trim().length > 2) && /^\S+@\S+\.\S+$/.test(who.email.trim());
const CODE: Record<string, string> = { Österreich: 'AT', Deutschland: 'DE', Schweiz: 'CH', Italien: 'IT', Frankreich: 'FR', Slowenien: 'SI', Kroatien: 'HR', Tschechien: 'CZ', Polen: 'PL', Spanien: 'ES', Portugal: 'PT', Slowakei: 'SK', Ungarn: 'HU' };
const NONE: Record<string, string> = { de: 'wird vor der Veröffentlichung eingetragen', en: 'will be added before publication', fr: 'complété avant la publication', it: 'completato prima della pubblicazione', es: 'se completa antes de publicar', pt: 'preenchido antes da publicação', nl: 'wordt voor publicatie ingevuld', pl: 'uzupełnimy przed publikacją', cs: 'doplní se před zveřejněním', sk: 'doplní sa pred zverejnením', sl: 'dopolnjeno pred objavo', hr: 'dopunjuje se prije objave', hu: 'a közzététel előtt kitöltjük', tr: 'yayından önce eklenecek', da: 'udfyldes før udgivelsen', sv: 'fylls i före publiceringen', nb: 'fylles ut før publisering', fi: 'täydennetään ennen julkaisua', mi: 'ka whakakīia i mua i te whakaputanga' };
/** `{{t:key}}` puts a button's own label into a text, so help and app always say the same. */
export function fill(md: string, lang = 'de', t: (key: string) => string = (k) => k): string {
  const v = (x: string) => x.trim() || `(${NONE[lang]})`, land = lang === 'de' || !CODE[who.land] ? who.land : new Intl.DisplayNames([lang, 'en'], { type: 'region' }).of(CODE[who.land]) ?? who.land;
  return md.replace(/\{\{t:([\w.]+)\}\}/g, (_, k) => t(k)).replaceAll('{{NAME}}', v(who.name)).replace(/\{\{STRASSE\}\}(, | {2}\n)/g, (_, end) => who.strasse.trim() ? who.strasse.trim() + end : '').replaceAll('{{ORT}}', v(who.ort)).replaceAll('{{LAND}}', land).replaceAll('{{EMAIL}}', v(who.email));
}
export const mail = who.email.trim();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Just enough Markdown for our own texts: headings, lists, paragraphs. */
export function html(md: string): string { return md.trim().split(/\n{2,}/).map((b) => { const h = /^(#{1,3}) /.exec(b)?.[1].length; return h ? `<h${h}>${esc(b.slice(h + 1))}</h${h}>` : b.startsWith('- ') ? `<ul>${b.split(/\n(?=- )/).map((l) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul>` : `<p>${esc(b).replace(/ {2}\n/g, '<br>')}</p>`; }).join('\n').replace(/([\w.+-]+@[\w.-]+\.[a-z]{2,})/g, '<a href="mailto:$1">$1</a>'); }
