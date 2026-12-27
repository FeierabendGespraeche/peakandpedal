import who from '../../rechtliches.json';

/** Fills the publisher's details into the legal texts. One file, used by the app, the website and the store pages. */
export const complete = [who.name, who.strasse, who.ort, who.email].every((x) => x.trim().length > 2) && /^\S+@\S+\.\S+$/.test(who.email.trim());
const LAND: Record<string, string> = { Österreich: 'Austria', Deutschland: 'Germany', Schweiz: 'Switzerland' };
export function fill(md: string, lang: 'de' | 'en' = 'de'): string {
  const none = lang === 'de' ? '(wird vor der Veröffentlichung eingetragen)' : '(will be added before publication)', v = (x: string) => x.trim() || none;
  return md.replaceAll('{{NAME}}', v(who.name)).replaceAll('{{STRASSE}}', v(who.strasse)).replaceAll('{{ORT}}', v(who.ort)).replaceAll('{{LAND}}', lang === 'en' ? LAND[who.land] ?? who.land : who.land).replaceAll('{{EMAIL}}', v(who.email));
}
export const mail = who.email.trim();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Just enough Markdown for our own texts: headings, lists, paragraphs. */
export function html(md: string): string { return md.trim().split(/\n{2,}/).map((b) => { const h = /^(#{1,3}) /.exec(b)?.[1].length; return h ? `<h${h}>${esc(b.slice(h + 1))}</h${h}>` : b.startsWith('- ') ? `<ul>${b.split(/\n(?=- )/).map((l) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul>` : `<p>${esc(b).replace(/ {2}\n/g, '<br>')}</p>`; }).join('\n').replace(/\b(\S+@\S+\.[a-z]{2,})\b/g, '<a href="mailto:$1">$1</a>'); }
