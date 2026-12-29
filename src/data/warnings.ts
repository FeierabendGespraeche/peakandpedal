import { request } from '../lib/net';
import { lang } from '../lib/i18n';
import { landAt } from './land';

/**
 * Official weather warnings in their own words. Only services whose licence allows it and that answer the phone directly:
 * USA: National Weather Service (free for any use). Canada: Environment and Climate Change Canada (the text must stay unchanged).
 */
export interface Warning { id: string; name: string; /** 1 minor, 2 moderate, 3 severe. */ level: 1 | 2 | 3; area: string; text: string; start?: number; end?: number; by: string; url: string }
const clean = (s: unknown) => String(s ?? '').replace(/\r/g, '').replace(/([^\n])\n(?!\n|[*-])/g, '$1 ').replace(/ {2,}/g, ' ').trim(), at = (s: unknown) => { const t = Date.parse(String(s ?? '')); return Number.isFinite(t) ? t : undefined; };
export function parseNws(f: any): Warning | null { const p = f?.properties; if (!p?.event || p.status !== 'Actual' || p.messageType === 'Cancel') return null; return { id: String(p.id), name: p.event, level: p.severity === 'Extreme' || p.severity === 'Severe' ? 3 : p.severity === 'Moderate' || p.severity === 'Unknown' ? 2 : 1, area: clean(p.areaDesc), text: [clean(p.description), clean(p.instruction)].filter(Boolean).join('\n\n'), start: at(p.onset ?? p.effective), end: at(p.ends ?? p.expires), by: p.senderName || 'National Weather Service', url: 'https://www.weather.gov/' }; }
export function parseCanada(f: any, l: 'en' | 'fr' = 'en'): Warning | null { const p = f?.properties; if (!p || p.status_en === 'ended') return null; const c = p.risk_colour_en; return { id: String(f.id), name: String(p[`alert_name_${l}`]), level: c === 'red' || c === 'orange' ? 3 : c === 'yellow' || p.alert_type === 'warning' ? 2 : 1, area: clean(p[`feature_name_${l}`]), text: clean(p[`alert_text_${l}`]), start: at(p.validity_datetime), end: at(p.event_end_datetime ?? p.expiration_datetime), by: l === 'fr' ? 'Environnement et Changement climatique Canada' : 'Environment and Climate Change Canada', url: l === 'fr' ? 'https://meteo.gc.ca/' : 'https://weather.gc.ca/' }; }
const memo = new Map<string, { t: number; w: Warning[] }>();
export async function warningsAt(lng: number, lat: number, now = Date.now()): Promise<Warning[]> {
  const land = landAt(lng, lat); if (land !== 'US' && land !== 'CA') return []; const x = lng.toFixed(2), y = lat.toFixed(2), l = lang() === 'fr' ? 'fr' : 'en', k = `${x},${y},${l}`; let m = memo.get(k);
  if (!m || now - m.t > 10 * 60e3) {
    const near = (d: number) => `${(+x - d).toFixed(3)},${(+y - d).toFixed(3)},${(+x + d).toFixed(3)},${(+y + d).toFixed(3)}`, j = await request<any>(land === 'US' ? `https://api.weather.gov/alerts/active?point=${y},${x}` : `https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=20&bbox=${near(.005)}`, { timeout: 15000, tries: 1 });
    m = { t: now, w: (j?.features ?? []).map((f: any) => land === 'US' ? parseNws(f) : parseCanada(f, l)).filter(Boolean) }; memo.set(k, m);
  }
  return m.w.filter((v) => !v.end || v.end > now).sort((a, b) => b.level - a.level);
}
/** Start, finish and the highest point: warning areas are as large as counties. */
export async function warningsOn(pts: { lng: number; lat: number; ele?: number }[]): Promise<Warning[]> { const top = pts.reduce((a, b) => (b.ele ?? 0) > (a.ele ?? 0) ? b : a), out = new Map<string, Warning>(); for (const p of new Set([pts[0], top, pts[pts.length - 1]])) for (const w of await warningsAt(p.lng, p.lat)) out.set(w.id, w); return [...out.values()].sort((a, b) => b.level - a.level); }
export const hasWarnings = (lng: number, lat: number) => ['US', 'CA'].includes(landAt(lng, lat) ?? '');
