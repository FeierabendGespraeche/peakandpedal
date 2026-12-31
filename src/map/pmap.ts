import { aerialCredit } from './aerial';
import { sheetCredit } from './official';
import { Map as GLMap, Marker, addProtocol, setWorkerUrl, AttributionControl, type GeoJSONSource, type LngLatBoundsLike, type MapMouseEvent } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { forNight, isRefuge, waterState } from '../data/places';
import type { LngLat, Parts, Place, PlaceKind, TrackPoint } from '../types';
import { split } from '../lib/surface';
import { bounds, simplify } from '../lib/geo';
import { lang, t } from '../lib/i18n';
import { settings } from '../lib/settings';
import { PATHS, type IconName } from '../ui/icons';
import { setupProtocols } from './tiles';
import { INK, style, TRACK, type Look } from './style';

/** Line pattern per ground, in line widths with round ends. The legend in the app draws the same patterns. */
export const DASH: Record<string, number[] | null> = { paved: null, gravel: [2.4, 2.2], path: [.01, 1.9], other: [2.6, 1.9, .01, 1.9] };
let prepared = false;
export const prepare = () => { if (prepared) return; prepared = true; setWorkerUrl(workerUrl); setupProtocols(addProtocol as any); };
export const PIN: Record<PlaceKind, string> = { hut: '#313124', shelter: '#c8371f', water: '#485564', food: '#7d7763', transit: '#586664', peak: '#ac997c', view: '#7b8aa0', medical: '#c8371f', toilet: '#939fa5', camp: '#4d4b38', bike: '#0e1110', nature: '#5c7350', guide: '#aea797' };
import type { FeatureCollection } from 'geojson';
type FC = FeatureCollection; const none: FC = { type: 'FeatureCollection', features: [] };
/** A line with gaps becomes several lines, so a paused stretch is not drawn as if it was walked. */
export function lines(pts: TrackPoint[]): LngLat[][] { const out: LngLat[][] = []; let cur: LngLat[] = []; for (const p of pts) { if (p.gap && cur.length) { out.push(cur); cur = []; } cur.push([p.lng, p.lat]); } if (cur.length) out.push(cur); return out.filter((l) => l.length > 1); }
const fc = (xs: { s: string; points: TrackPoint[] }[]): FC => ({ type: 'FeatureCollection', features: xs.flatMap(({ s, points }) => lines(points).map((coordinates) => ({ type: 'Feature' as const, properties: { s }, geometry: { type: 'LineString' as const, coordinates } }))) });
function pin(kind: PlaceKind): ImageData {
  const s = 76, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d')!; g.shadowColor = 'rgba(14,17,16,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(38, 37, 32, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = PIN[kind]; g.beginPath(); g.arc(38, 37, 27.5, 0, 7); g.fill();
  g.translate(38 - 18, 37 - 18); g.scale(1.5, 1.5); g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(PATHS[kind])); return g.getImageData(0, 0, s, s);
}
export interface Opts { look?: Look; center?: [number, number, number]; box?: LngLatBoundsLike; pad?: number | { top: number; bottom: number; left: number; right: number }; interactive?: boolean; buffer?: boolean; pitch?: number; bearing?: number; ratio?: number; places?: boolean; attribution?: 'compact' | 'none' }

export class PMap {
  readonly map: GLMap; ready = false; private data: Record<string, FC> = { trail: none, route: none, track: none, done: none, places: none }; private three = false; private marks: Marker[] = []; private me: Marker | null = null; private look: Look; private hidden: string[] = [];
  constructor(el: HTMLElement, o: Opts = {}) {
    prepare(); this.look = o.look ?? settings.value.map; const [x, y, z] = o.center ?? settings.value.center;
    this.map = new GLMap({ container: el, style: this.style(), ...(o.box ? { bounds: o.box, fitBoundsOptions: { padding: o.pad ?? 40 } } : { center: [x, y] as LngLat, zoom: z }), pitch: o.pitch ?? 0, bearing: o.bearing ?? 0, interactive: o.interactive !== false, attributionControl: false, maxPitch: 78, minZoom: 3, maxZoom: 18.5, fadeDuration: 150, pixelRatio: o.ratio ?? Math.min(3, devicePixelRatio), refreshExpiredTiles: false, canvasContextAttributes: { preserveDrawingBuffer: !!o.buffer, antialias: false }, locale: { 'Map.Title': t('tab.map'), 'AttributionControl.ToggleAttribution': t('src.title') }, cooperativeGestures: false } as any);
    if (o.attribution !== 'none') { this.map.addControl(new AttributionControl({ compact: true }), 'bottom-left'); this.map.once('load', () => setTimeout(() => { const a = el.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); }, 7000)); }
    this.map.touchZoomRotate.enableRotation(); this.map.on('style.load', () => { this.overlay(); this.credit(); }); this.map.on('moveend', () => this.credit()); this.map.on('error', () => undefined); // missing tiles are normal without reception
    this.map.on('styleimagemissing', (e: any) => { if (e.id.startsWith('pin-')) this.image(e.id); });
  }
  /** Under aerial images and official maps only the sources in view are named. */
  private credit() { const id = this.look === 'aerial' ? 'a' : 'o', s = id === 'a' || this.look === 'official' ? this.map.getSource(id) : undefined, b = this.map.getBounds(); if (!s) return; const c = (id === 'a' ? aerialCredit : sheetCredit)([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], this.map.getZoom()); if (s.attribution === c) return; s.attribution = c; this.map.fire('sourcedata', { dataType: 'source', sourceDataType: 'metadata', sourceId: id } as any); }
  private style() { const s = settings.value; return style(this.look, lang(), s.high === 'ft', s.mode === 'bike'); }
  private image(id: string) { if (!this.map.hasImage(id)) this.map.addImage(id, pin(id.slice(4) as PlaceKind), { pixelRatio: 2 }); }
  private overlay() {
    const m = this.map, light = this.look === 'aerial' || this.look === 'night' ? '#0e1110' : '#ffffff', L = { 'line-join': 'round', 'line-cap': 'round' } as const, w = (a: number, b: number) => ['interpolate', ['linear'], ['zoom'], 9, a, 15, b] as any;
    for (const k of Object.keys(this.data)) if (!m.getSource(k)) m.addSource(k, { type: 'geojson', data: this.data[k], ...(k === 'places' ? {} : { tolerance: .5 }) });
    const before = this.look !== 'official' && m.getLayer('contour-text') ? 'contour-text' : undefined, line = (id: string, source: string, color: string, width: any, x: object = {}, s?: string) => { if (!m.getLayer(id)) m.addLayer({ id, type: 'line', source, layout: L, ...(s === undefined ? {} : { filter: ['==', ['get', 's'], s] as any }), paint: { 'line-color': color, 'line-width': width, ...x } }, before); },
      ground = (source: string, color: string, width: any) => { line(`${source}-l`, source, color, width, {}, ''); for (const [s, d] of Object.entries(DASH)) line(`${source}-${s}`, source, color, width, d ? { 'line-dasharray': d } : {}, s); };
    line('trail-e', 'trail', light, w(5, 10), { 'line-opacity': .92 }); ground('trail', light === '#ffffff' ? '#3d4a5a' : '#b4c3d6', w(3, 5.5)); line('route-e', 'route', light, w(5, 10), { 'line-opacity': .92 }); ground('route', TRACK, w(3, 5.5)); line('done-l', 'done', '#7d7763', w(3, 5.5)); line('track-e', 'track', light, w(5, 9), { 'line-opacity': .92 }); line('track-l', 'track', this.look === 'night' ? '#d8cfbe' : INK, w(3, 5));
    for (const k of Object.keys(PIN)) this.image(`pin-${k}`);
    // places picked for the way stand on a ring, whatever their kind
    if (!m.getLayer('places-m')) m.addLayer({ id: 'places-m', type: 'circle', source: 'places', filter: ['==', ['get', 'mark'], true], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 12, 13, 19, 16, 23], 'circle-color': '#d8cfbe', 'circle-stroke-color': '#0e1110', 'circle-stroke-width': 2 } });
    if (!m.getLayer('places-l')) m.addLayer({ id: 'places-l', type: 'symbol', source: 'places', layout: { 'icon-image': ['concat', 'pin-', ['get', 'kind']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, .5, 13, .82, 16, 1], 'symbol-sort-key': ['get', 'rank'], 'icon-padding': 1, 'text-field': ['step', ['zoom'], '', 13, ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.4], 'text-optional': true, 'text-max-width': 8 }, paint: { 'text-color': this.look === 'night' || this.look === 'aerial' ? '#f6f1e4' : INK, 'text-halo-color': this.look === 'night' || this.look === 'aerial' ? 'rgba(14,17,16,.85)' : 'rgba(255,255,255,.92)', 'text-halo-width': 1.6 } });
    this.filter(); this.ready = true; if (this.three) this.terrain(true);
  }
  private filter() { // signposts would cover the map, so they come when it is close enough to walk by
    const h = this.hidden, on: any = h.includes('hut') && !h.includes('shelter') ? ['any', ['!', ['in', ['get', 'kind'], ['literal', h]]], ['==', ['get', 'refuge'], true]] : ['!', ['in', ['get', 'kind'], ['literal', h]]]; if (this.map.getLayer('places-l')) this.map.setFilter('places-l', ['any', ['==', ['get', 'mark'], true], ['all', on, ['step', ['zoom'], ['!', ['in', ['get', 'sort'], ['literal', ['guide', 'toilet', 'point']]]], 13, ['!', ['in', ['get', 'sort'], ['literal', ['guide', 'point']]]], 14.5, true]]] as any);
  }
  setHidden(k: string[]) { this.hidden = k; this.filter(); }
  private put(k: string, d: FC) { this.data[k] = d; (this.map.getSource(k) as GeoJSONSource | undefined)?.setData(d); }
  /** With `parts` the ground shows in the line itself: solid, dashed or dotted. */
  setLine(k: 'trail' | 'route' | 'track' | 'done', pts: TrackPoint[], parts?: Parts) { const thin = (p: TrackPoint[]) => pts.length > 1500 ? simplify(p, 1.5) : p; this.put(k, pts.length > 1 ? fc(split(pts, parts).map((x) => ({ s: x.s, points: thin(x.points) }))) : none); }
  setPlaces(ps: Place[], marks?: Set<string>) { const rank: Record<PlaceKind, number> = { hut: 0, shelter: 1, medical: 2, water: 3, peak: 4, food: 5, view: 6, transit: 7, nature: 6.2, camp: 6.4, bike: 6.6, toilet: 7.5, guide: 9 }; this.put('places', { type: 'FeatureCollection', features: ps.map((p) => ({ type: 'Feature', properties: { ...(marks?.has(p.id) ? { mark: true } : {}), id: p.id, kind: p.kind, name: p.name, sort: p.kind === 'medical' && (p.tags.emergency === 'access_point' || p.tags.highway === 'emergency_access_point') || p.kind === 'nature' && p.tags.ford ? 'point' : p.tags.highway === 'trailhead' || p.tags.amenity === 'parking' ? 'head' : p.kind, refuge: isRefuge(p), rank: p.kind === 'shelter' && !forNight(p) ? 4.5 : p.kind === 'water' && waterState(p) !== 'yes' ? 3.5 : p.kind === 'nature' && p.tags.ford ? 8.5 : p.tags.amenity === 'parking' ? 5.5 : rank[p.kind], ...(marks?.has(p.id) ? { rank: -1 } : {}) }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) }); }
  placeAt(e: MapMouseEvent): string | undefined { const { x, y } = e.point; return this.map.getLayer('places-l') ? this.map.queryRenderedFeatures([[x - 12, y - 12], [x + 12, y + 12]], { layers: ['places-l'] })[0]?.properties?.id : undefined; }
  setLook(l: Look) { this.look = l; this.refresh(); }
  refresh() { this.ready = false; const p = this.three; if (p) this.map.setTerrain(null); this.map.setStyle(this.style(), { diff: false }); }
  /** 3D terrain has its own source: sharing it with the shading would lower the quality of both. */
  terrain(on: boolean, exaggeration = 1.25) {
    this.three = on; const m = this.map; if (!m.isStyleLoaded() && !this.ready) return; if (!on) { m.setTerrain(null); return; }
    if (!m.getSource('dt')) m.addSource('dt', { type: 'raster-dem', tiles: ['pp://d/{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 512, maxzoom: 13 }); m.setTerrain({ source: 'dt', exaggeration });
    m.setSky({ 'sky-color': this.look === 'night' ? '#0e1110' : '#93a9ba', 'horizon-color': this.look === 'night' ? '#20261c' : '#e4e2da', 'fog-color': this.look === 'night' ? '#191b18' : '#dcdcd4', 'fog-ground-blend': .72, 'horizon-fog-blend': .6, 'sky-horizon-blend': .75, 'atmosphere-blend': 0 } as any);
  }
  get is3d() { return this.three; }
  position(p: { lng: number; lat: number; acc?: number; heading?: number } | null) {
    if (!p) { this.me?.remove(); this.me = null; return; } if (!this.me) { const e = document.createElement('div'); e.className = 'me'; e.innerHTML = '<i></i><b></b>'; this.me = new Marker({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([p.lng, p.lat]).addTo(this.map); }
    this.me.setLngLat([p.lng, p.lat]); const h = p.heading; this.me.getElement().classList.toggle('dir', h !== undefined && h >= 0); if (h !== undefined && h >= 0) this.me.setRotation(h); this.me.getElement().classList.toggle('weak', (p.acc ?? 0) > 60);
  }
  /** HTML markers for things a person edits or opens: route points, photos, breaks. */
  setMarks(xs: { lng: number; lat: number; el: HTMLElement; drag?: (l: LngLat) => void; anchor?: 'center' | 'left' }[]) { this.marks.forEach((m) => m.remove()); this.marks = xs.map((x) => { const m = new Marker({ element: x.el, draggable: !!x.drag, anchor: x.anchor ?? 'center' }).setLngLat([x.lng, x.lat]).addTo(this.map); if (x.drag) m.on('dragend', () => { const l = m.getLngLat(); x.drag!([l.lng, l.lat]); }); return m; }); }
  fit(pts: { lng: number; lat: number }[], pad: { top: number; bottom: number; left: number; right: number }, o: { duration?: number; maxZoom?: number } = {}) { const b = bounds(pts); if (!b) return; if (pts.length < 2 || (b[0] === b[2] && b[1] === b[3])) this.map.easeTo({ center: [b[0], b[1]], zoom: Math.max(this.map.getZoom(), 13), padding: pad, duration: o.duration ?? 600 }); else this.map.fitBounds(b as any, { padding: pad, maxZoom: o.maxZoom ?? 15.5, duration: o.duration ?? 600 }); }
  view(): [number, number, number, number] { const b = this.map.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; }
  idle(ms = 12000) { return new Promise<void>((ok) => { const x = setTimeout(ok, ms); this.map.once('idle', () => { clearTimeout(x); ok(); }); this.map.triggerRepaint(); }); }
  remove() { this.setMarks([]); this.me?.remove(); this.map.remove(); }
}
export const pinEl = (cls: string, html = '', label = ''): HTMLElement => { const e = document.createElement(label ? 'button' : 'div'); e.className = `pin ${cls}`; if (label) { (e as HTMLButtonElement).type = 'button'; e.setAttribute('aria-label', label); } e.innerHTML = html; return e; };
export const iconSvg = (n: IconName, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

let probe: boolean | undefined;
export function canMap(): boolean { if (probe === undefined) try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); probe = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { probe = false; } return probe; }

/** Draws a still picture of a track for the list and for sharing. */
export async function snapshot(pts: TrackPoint[], w: number, h: number, o: { ratio?: number; pad?: Opts['pad']; look?: Look; ends?: boolean } = {}): Promise<HTMLCanvasElement | null> {
  const b = bounds(pts); if (!b || !canMap()) return null; const el = document.createElement('div'); el.style.cssText = `position:fixed;left:-5000px;top:0;width:${w}px;height:${h}px`; document.body.append(el);
  let m: PMap | null = null; try { m = new PMap(el, { box: b as any, pad: o.pad ?? 28, interactive: false, buffer: true, ratio: o.ratio ?? 2, look: o.look ?? 'topo', attribution: 'none' }); m.setLine('route', pts); await new Promise<void>((ok) => { m!.map.once('load', () => ok()); setTimeout(ok, 9000); }); await m.idle(9000); const src = m.map.getCanvas(), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d')!; g.drawImage(src, 0, 0);
    if (o.ends) { const k = c.width / w, a = pts[0], z = pts[pts.length - 1], dot = (p: TrackPoint, f: string) => { const q = m!.map.project([p.lng, p.lat]); g.beginPath(); g.arc(q.x * k, q.y * k, 6.5 * k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(q.x * k, q.y * k, 4.6 * k, 0, 7); g.fillStyle = f; g.fill(); }; if (Math.hypot(a.lng - z.lng, a.lat - z.lat) > .002) dot(z, TRACK); dot(a, INK); }
    return c; } catch { return null; } finally { m?.remove(); el.remove(); }
}
