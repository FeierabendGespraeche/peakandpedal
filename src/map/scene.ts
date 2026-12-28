import { Map as GLMap } from 'maplibre-gl';
import { elevation } from './tiles';
import { hasOwnAerial } from './aerial';
import { canMap, prepare } from './pmap';
import type { Place } from '../types';

/**
 * A picture of a mountain, drawn from what is measured there: the real shape of the ground with the aerial image on it.
 * A summit is seen from the side that shows it best, a viewpoint shows what lies in front of it.
 */
type P = { lng: number; lat: number };
const M = 111_195, rad = Math.PI / 180;
const off = (p: P, b: number, d: number): P => ({ lng: p.lng + Math.sin(b * rad) * d / M / Math.cos(p.lat * rad), lat: p.lat + Math.cos(b * rad) * d / M });
const BEARINGS = Array.from({ length: 16 }, (_, i) => i * 22.5), h = async (p: P) => (await elevation(p.lng, p.lat)) ?? NaN;
export interface Camera { from: P; high: number; to: P; aim: number; fov: number }

/** Looks for the side with a free view, the most mountain in front and, when equal, the sun behind. */
export async function summitCamera(p: P, least = 1100): Promise<Camera | null> {
  const top = Math.max(await h(p), ...(await Promise.all([0, 90, 180, 270].map((b) => h(off(p, b, 25))))).filter(Number.isFinite)); if (!Number.isFinite(top)) return null;
  const rays = await Promise.all(BEARINGS.map(async (b) => ({ b, e: await Promise.all([200, 400, 700, 1100, 1600, 2200, 3000, 4000, 5200].map(async (d) => [d, await h(off(p, b, d))] as const)) })));
  let best: { s: number; c: Camera } | null = null;
  for (const { b, e } of rays) for (const [d, ground] of e) {
    if (d < least || !Number.isFinite(ground)) continue; const front = e.filter((x) => x[0] < d && Number.isFinite(x[1])), low = Math.min(ground, ...front.map((x) => x[1])), rise = top - low, high = Math.max(ground + 70, top - rise * .38);
    // nothing on the way may hide the summit
    const free = Math.min(...front.map(([x, g]) => top + (high - top) * x / d - g)), hidden = free < 12 ? 400 : 0, size = rise / d, near = high > top + 40 ? (high - top) * .6 : 0;
    const s = Math.min(size, .45) * 900 - Math.max(0, size - .45) * 700 + Math.cos((b - 170) * rad) * 60 - hidden - near - (d > 4500 ? 30 : 0); if (!best || s > best.s) best = { s, c: { from: off(p, b, d), high, to: p, aim: top - rise * .3, fov: 38 } };
  } return best?.c ?? null;
}
/** Where the ground falls away first and rises again far off, there is something to see. */
export async function outlookCamera(p: P, up = 22): Promise<Camera | null> {
  const here = await h(p); if (!Number.isFinite(here)) return null;
  const all = await Promise.all(BEARINGS.map(async (b) => { const e = await Promise.all([80, 250, 600, 1200, 2500, 5000, 8000].map((d) => h(off(p, b, d)))); if (e.some((x) => !Number.isFinite(x))) return { b, s: -1e9, far: here }; const wall = Math.max((e[0] - here) / 80, (e[1] - here) / 250, (e[2] - here) / 600); return { b, s: -Math.max(0, wall) * 1500 + Math.min(400, here - e[2]) * .5 + Math.min(700, here - e[3]) * .5 + Math.min(900, Math.max(e[5], e[6]) - Math.min(e[3], e[4])) * .35 + Math.cos((b - 340) * rad) * 40, far: (e[4] + e[5]) / 2 }; }));
  const x = all.sort((a, c) => c.s - a.s)[0], to = off(p, x.b, 4000), high = here + up; return x.s < -1e8 ? null : { from: p, high, to, aim: Math.max(high - 900, Math.min(high + 120, x.far)), fov: 50 };
}
/** A pass has no top to look at: there the view from it is worth more. */
const isSummit = (p: Place) => p.kind === 'peak' && p.tags.natural !== 'saddle' && p.tags.mountain_pass !== 'yes';
let line: Promise<unknown> = Promise.resolve();
/** One at a time: every picture needs its own small 3D map for a few seconds. */
export function scene(p: Place, w: number, ht: number, o: { ratio?: number; ms?: number } = {}): Promise<{ blob: Blob; done: boolean } | null> { const x = line.then(() => draw(p, w, ht, o)); line = x.catch(() => undefined); return x; }
async function draw(p: Place, w: number, ht: number, o: { ratio?: number; ms?: number }): Promise<{ blob: Blob; done: boolean } | null> {
  if (!canMap()) return null; const sharp = hasOwnAerial(p.lng, p.lat), c = await (isSummit(p) ? summitCamera(p, sharp ? 1100 : 1600) : outlookCamera(p, sharp ? 22 : 90)); if (!c) return null; // the satellite mosaic is coarse, so stay further away
  prepare(); const el = document.createElement('div'); el.style.cssText = `position:fixed;left:-5000px;top:0;width:${w}px;height:${ht}px`; document.body.append(el); let m: GLMap | null = null;
  try {
    m = new GLMap({ container: el, interactive: false, attributionControl: false, maxPitch: 88, fadeDuration: 0, pixelRatio: o.ratio ?? 2, centerClampedToGround: false, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: false }, center: [p.lng, p.lat], zoom: 12, style: { version: 8,
      sources: { a: { type: 'raster', tiles: ['pp://a/{z}/{x}/{y}'], tileSize: 256, maxzoom: sharp ? 16 : 14 }, d: { type: 'raster-dem', tiles: ['pp://d/{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 512, maxzoom: 13 }, s: { type: 'raster-dem', tiles: ['pp://d/{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 512, maxzoom: 13 } },
      layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#69705a' } }, { id: 'a', type: 'raster', source: 'a', paint: { 'raster-fade-duration': 0, 'raster-saturation': sharp ? .22 : .1, 'raster-contrast': sharp ? .16 : .1, 'raster-brightness-min': sharp ? 0 : .06 } }, { id: 's', type: 'hillshade', source: 's', paint: { 'hillshade-exaggeration': .42, 'hillshade-shadow-color': '#1c2430', 'hillshade-highlight-color': 'rgba(255,246,224,.4)', 'hillshade-accent-color': '#1c2430', 'hillshade-illumination-direction': 200 } }],
      terrain: { source: 'd', exaggeration: 1 }, sky: { 'sky-color': '#6f9cc4', 'horizon-color': '#dfe7ea', 'fog-color': '#c9d6de', 'fog-ground-blend': .78, 'horizon-fog-blend': .7, 'sky-horizon-blend': .85, 'atmosphere-blend': 0 } } } as any);
    m.on('error', () => undefined); await new Promise<void>((ok) => { m!.once('load', () => ok()); setTimeout(ok, 8000); });
    m.setVerticalFieldOfView(c.fov); m.jumpTo(m.calculateCameraOptionsFromTo([c.from.lng, c.from.lat] as any, c.high, [c.to.lng, c.to.lat] as any, c.aim));
    const done = await new Promise<boolean>((ok) => { setTimeout(() => ok(false), o.ms ?? 25000); m!.once('idle', () => ok(true)); m!.triggerRepaint(); }); if (!done && !m.areTilesLoaded() && !navigator.onLine) return null;
    const k = m.getCanvas(), g = document.createElement('canvas'); g.width = k.width; g.height = k.height; const x = g.getContext('2d')!; x.drawImage(k, 0, 0); const blob = await new Promise<Blob | null>((ok) => g.toBlob(ok, 'image/jpeg', .84)); return blob && { blob, done };
  } catch { return null; } finally { m?.remove(); el.remove(); }
}
