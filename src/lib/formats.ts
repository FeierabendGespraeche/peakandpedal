import { unzipSync, strFromU8 } from 'fflate';
import type { Sport, TrackPoint, Waypoint } from '../types';

export interface Imported { name: string; points: TrackPoint[]; via: Waypoint[]; sport?: Sport; timed: boolean; source: string }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const num = (v: string | null | undefined) => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? n : undefined; };
const all = (e: Element | Document, tag: string) => [...e.getElementsByTagNameNS('*', tag)];
const one = (e: Element | Document, tag: string) => e.getElementsByTagNameNS('*', tag)[0] as Element | undefined;
const child = (e: Element, tag: string) => [...e.children].find((c) => c.localName === tag)?.textContent?.trim();
const valid = (p: { lng?: number; lat?: number }) => p.lng !== undefined && p.lat !== undefined && Math.abs(p.lng) <= 180 && Math.abs(p.lat) <= 90;

export function guessSport(s?: string | null): Sport | undefined {
  const t = (s ?? '').toLowerCase(); if (!t) return undefined;
  if (/mtb|mountain.?bik/.test(t)) return 'mtb';
  if (/gravel|cyclocross/.test(t)) return 'gravel';
  if (/cycl|bik|ride|rad/.test(t)) return 'road';
  if (/run|lauf|jog/.test(t)) return 'run';
  if (/ski|snowshoe/.test(t)) return 'ski';
  if (/hik|walk|wander|berg/.test(t)) return 'hike';
  return undefined;
}
function xml(text: string): Document {
  const d = new DOMParser().parseFromString(text.replace(/^\uFEFF/, ''), 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new Error('file.broken');
  return d;
}
function gpxPoint(e: Element, first: boolean): TrackPoint | null {
  const p: TrackPoint = { lng: num(e.getAttribute('lon'))!, lat: num(e.getAttribute('lat'))! }; if (!valid(p)) return null;
  const ele = num(child(e, 'ele')), t = Date.parse(child(e, 'time') ?? ''), h = num(one(e, 'hr')?.textContent);
  if (ele !== undefined) p.ele = ele; if (Number.isFinite(t)) p.t = t; if (h) p.h = h; if (first) p.gap = true;
  return p;
}
export function parseGpx(text: string): Imported {
  const d = xml(text), pts: TrackPoint[] = [];
  const segs = all(d, 'trkseg'), take = (es: Element[]) => es.forEach((e, i) => { const p = gpxPoint(e, i === 0 && pts.length > 0); if (p) pts.push(p); });
  if (segs.length) segs.forEach((s) => take(all(s, 'trkpt'))); else all(d, 'rte').slice(0, 1).forEach((r) => take(all(r, 'rtept')));
  const via = all(d, 'wpt').map((e) => ({ lng: num(e.getAttribute('lon'))!, lat: num(e.getAttribute('lat'))!, name: child(e, 'name') || undefined, note: child(e, 'desc') || undefined })).filter(valid);
  const trk = one(d, 'trk') ?? one(d, 'rte'), meta = one(d, 'metadata');
  return { name: (trk && child(trk, 'name')) || (meta && child(meta, 'name')) || '', points: pts, via, sport: guessSport(trk && child(trk, 'type')), timed: isTimed(pts), source: d.documentElement.getAttribute('creator') ?? 'GPX' };
}
export function parseTcx(text: string): Imported {
  const d = xml(text), pts: TrackPoint[] = [];
  for (const tr of all(d, 'Track')) all(tr, 'Trackpoint').forEach((e, i) => {
    const p: TrackPoint = { lng: num(one(e, 'LongitudeDegrees')?.textContent)!, lat: num(one(e, 'LatitudeDegrees')?.textContent)! }; if (!valid(p)) return;
    const ele = num(one(e, 'AltitudeMeters')?.textContent), t = Date.parse(one(e, 'Time')?.textContent ?? ''), hr = one(e, 'HeartRateBpm'), h = num(hr && one(hr, 'Value')?.textContent);
    if (ele !== undefined) p.ele = ele; if (Number.isFinite(t)) p.t = t; if (h) p.h = h; if (i === 0 && pts.length) p.gap = true; pts.push(p);
  });
  const c = one(d, 'Course'), via = all(d, 'CoursePoint').map((e) => ({ lng: num(one(e, 'LongitudeDegrees')?.textContent)!, lat: num(one(e, 'LatitudeDegrees')?.textContent)!, name: child(e, 'Name') })).filter(valid);
  return { name: (c && child(c, 'Name')) || '', points: pts, via, sport: guessSport(one(d, 'Activity')?.getAttribute('Sport')), timed: isTimed(pts) && !c, source: 'TCX' };
}
export function parseKml(text: string): Imported {
  const d = xml(text), pts: TrackPoint[] = [], via: Waypoint[] = [];
  const coords = (s: string) => s.trim().split(/\s+/).map((c) => { const [lng, lat, ele] = c.split(',').map(Number); const p: TrackPoint = { lng, lat }; if (Number.isFinite(ele) && ele !== 0) p.ele = ele; return p; }).filter((p) => valid(p) && Number.isFinite(p.lng) && Number.isFinite(p.lat));
  for (const l of all(d, 'LineString')) coords(one(l, 'coordinates')?.textContent ?? '').forEach((p, i) => { if (i === 0 && pts.length) p.gap = true; pts.push(p); });
  for (const tr of all(d, 'Track')) { const when = all(tr, 'when').map((e) => Date.parse(e.textContent ?? '')); all(tr, 'coord').forEach((e, i) => { const [lng, lat, ele] = (e.textContent ?? '').trim().split(/\s+/).map(Number); if (!valid({ lng, lat }) || !Number.isFinite(lng)) return; const p: TrackPoint = { lng, lat }; if (Number.isFinite(ele)) p.ele = ele; if (Number.isFinite(when[i])) p.t = when[i]; pts.push(p); }); }
  for (const m of all(d, 'Placemark')) { const pt = one(m, 'Point'); if (pt) { const c = coords(one(pt, 'coordinates')?.textContent ?? '')[0]; if (c) via.push({ lng: c.lng, lat: c.lat, name: child(m, 'name') }); } }
  const doc = one(d, 'Document') ?? one(d, 'Placemark');
  return { name: (doc && child(doc, 'name')) || '', points: pts, via, timed: isTimed(pts), source: 'KML' };
}
export async function parseFit(buf: ArrayBuffer): Promise<Imported> {
  const { default: FitParser } = await import('fit-file-parser');
  const data = await new Promise<any>((ok, no) => new FitParser({ force: true, speedUnit: 'm/s', lengthUnit: 'm', mode: 'list' }).parse(buf as any, (e: any, d: any) => e ? no(new Error('file.broken')) : ok(d)));
  const pts: TrackPoint[] = [];
  for (const r of data.records ?? []) {
    const p: TrackPoint = { lng: r.position_long, lat: r.position_lat }; if (!valid(p) || !Number.isFinite(p.lng)) continue;
    const ele = r.enhanced_altitude ?? r.altitude, t = r.timestamp ? +new Date(r.timestamp) : NaN; if (Number.isFinite(ele)) p.ele = ele; if (Number.isFinite(t)) p.t = t; if (r.heart_rate) p.h = r.heart_rate; pts.push(p);
  }
  const course = (data.file_ids?.[0]?.type ?? data.file_id?.type) === 'course';
  const via = (data.course_points ?? []).map((c: any) => ({ lng: c.position_long, lat: c.position_lat, name: c.name })).filter(valid);
  const s = data.sessions?.[0], sub = s?.sub_sport && s.sub_sport !== 'generic' ? s.sub_sport : s?.sport;
  return { name: data.courses?.[0]?.name ?? data.course?.name ?? '', points: pts, via, sport: guessSport(sub), timed: isTimed(pts) && !course, source: String(data.file_ids?.[0]?.manufacturer ?? data.file_id?.manufacturer ?? 'FIT') };
}
/** A track with real times over more than a minute is a finished tour, otherwise a route. */
const isTimed = (p: TrackPoint[]) => p.length > 1 && p[0].t !== undefined && p[p.length - 1].t !== undefined && p[p.length - 1].t! - p[0].t! > 60e3;

export async function parseFile(name: string, buf: ArrayBuffer): Promise<Imported> {
  const u = new Uint8Array(buf); let ext = name.toLowerCase().split('.').pop() ?? '';
  if (u.length > 60e6) throw new Error('file.large');
  if (u[0] === 0x50 && u[1] === 0x4b) { // zip: kmz or a zipped export
    const files = unzipSync(u, { filter: (f) => /\.(gpx|tcx|kml|fit)$/i.test(f.name) && f.originalSize < 60e6 }), first = Object.keys(files)[0]; if (!first) throw new Error('file.unknown');
    const x = files[first]; return parseFile(first, x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) as ArrayBuffer);
  }
  const isFit = u.length > 12 && String.fromCharCode(u[8], u[9], u[10], u[11]) === '.FIT';
  let r: Imported;
  if (isFit) r = await parseFit(buf); else {
    const text = strFromU8(u), head = text.slice(0, 2000); if (/<gpx/i.test(head)) ext = 'gpx'; else if (/<TrainingCenterDatabase/i.test(head)) ext = 'tcx'; else if (/<kml/i.test(head)) ext = 'kml'; else throw new Error('file.unknown');
    r = ext === 'gpx' ? parseGpx(text) : ext === 'tcx' ? parseTcx(text) : parseKml(text);
  }
  if (r.points.length < 2) throw new Error('file.empty');
  r.name = r.name || name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return r;
}
export function writeGpx(o: { name: string; points: TrackPoint[]; via?: Waypoint[]; note?: string; sport?: Sport; times?: boolean; heart?: boolean }): string {
  const c = (v: number) => v.toFixed(6), segs: TrackPoint[][] = [[]];
  for (const p of o.points) { if (p.gap && segs[segs.length - 1].length) segs.push([]); segs[segs.length - 1].push(p); }
  const pt = (p: TrackPoint) => `<trkpt lat="${c(p.lat)}" lon="${c(p.lng)}">${p.ele !== undefined ? `<ele>${p.ele.toFixed(1)}</ele>` : ''}${o.times !== false && p.t !== undefined ? `<time>${new Date(p.t).toISOString()}</time>` : ''}${o.heart && p.h ? `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${Math.round(p.h)}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>` : ''}</trkpt>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Peak &amp; Pedal" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">\n<metadata><name>${esc(o.name)}</name></metadata>\n${(o.via ?? []).map((w) => `<wpt lat="${c(w.lat)}" lon="${c(w.lng)}"><name>${esc(w.name ?? '')}</name>${w.note ? `<desc>${esc(w.note)}</desc>` : ''}</wpt>`).join('\n')}\n<trk><name>${esc(o.name)}</name>${o.note ? `<desc>${esc(o.note)}</desc>` : ''}${o.sport ? `<type>${{ hike: 'hiking', run: 'running', mtb: 'mountain biking', gravel: 'gravel cycling', road: 'cycling', ski: 'ski touring' }[o.sport]}</type>` : ''}\n${segs.map((s) => `<trkseg>${s.map(pt).join('')}</trkseg>`).join('\n')}\n</trk>\n</gpx>\n`;
}
export const fileName = (s: string) => (s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^\w\d -]+/g, '').trim().replace(/\s+/g, '-') || 'tour').slice(0, 60);
