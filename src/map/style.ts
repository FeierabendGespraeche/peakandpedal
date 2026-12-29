import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { demSource, DEM_MAX, VEC_MAX } from './tiles';

export type Look = 'topo' | 'grey' | 'night' | 'aerial' | 'official';
interface C { land: string; wood: string; grass: string; rock: string; ice: string; sand: string; built: string; park: string; water: string; waterLine: string; contour: string; contourText: string; road: string; roadEdge: string; major: string; track: string; path: string; pathEdge: string; rail: string; lift: string; border: string; text: string; halo: string; waterText: string; shadow: string; light: string; building: string; relief: number }
const LOOKS: Record<Exclude<Look, 'official'>, C> = {
  topo: { land: '#f3f0e8', wood: '#c3d0a8', grass: '#e2e6c8', rock: '#dcd8d0', ice: '#eef5f8', sand: '#ece1c4', built: '#e4ddd2', park: '#5f7a4a', water: '#9fcbdc', waterLine: '#6ba9c4', contour: '#a9763f', contourText: '#8a5a28', road: '#ffffff', roadEdge: '#b3a893', major: '#f3d58a', track: '#7d6a4a', path: '#3a2f22', pathEdge: '#fbf9f3', rail: '#6b6b6b', lift: '#485564', border: '#8a5fa0', text: '#1b1c17', halo: '#fbf9f4', waterText: '#2a6a88', shadow: '#4b463c', light: '#ffffff', building: '#c9bfae', relief: .52 },
  grey: { land: '#f1f0ed', wood: '#dbdcd6', grass: '#e9e9e4', rock: '#dedcd8', ice: '#f6f8f9', sand: '#e9e6de', built: '#e3e0db', park: '#7c8277', water: '#c3ccd2', waterLine: '#9cabb5', contour: '#a19c92', contourText: '#7b766b', road: '#ffffff', roadEdge: '#bdb8ae', major: '#fbf4e2', track: '#8f8a7e', path: '#4d4b43', pathEdge: '#fafaf8', rail: '#8a8a88', lift: '#7b8aa0', border: '#9a93a3', text: '#2a2a27', halo: '#f7f6f3', waterText: '#5b7484', shadow: '#55524a', light: '#ffffff', building: '#cfcac1', relief: .42 },
  night: { land: '#191b18', wood: '#20261c', grass: '#1f221b', rock: '#26251f', ice: '#2c3337', sand: '#29261e', built: '#24231e', park: '#5d7050', water: '#203640', waterLine: '#35596a', contour: '#6f5a3c', contourText: '#a58a60', road: '#5a564b', roadEdge: '#0e1110', major: '#8a7440', track: '#a08e6b', path: '#e6dcc6', pathEdge: '#141613', rail: '#6d6d6a', lift: '#7b8aa0', border: '#7d6a8c', text: '#ece8dd', halo: '#121411', waterText: '#8fbdd1', shadow: '#000000', light: '#4a4a40', building: '#37342b', relief: .6 },
  aerial: { land: '#3a3f35', wood: 'rgba(0,0,0,0)', grass: 'rgba(0,0,0,0)', rock: 'rgba(0,0,0,0)', ice: 'rgba(0,0,0,0)', sand: 'rgba(0,0,0,0)', built: 'rgba(0,0,0,0)', park: '#b8cf9d', water: 'rgba(0,0,0,0)', waterLine: 'rgba(143,200,222,.7)', contour: 'rgba(255,244,214,.45)', contourText: '#fff3d6', road: 'rgba(255,255,255,.75)', roadEdge: 'rgba(14,17,16,.5)', major: '#f3d58a', track: '#f0dfb8', path: '#fff6dc', pathEdge: 'rgba(14,17,16,.65)', rail: '#dddddd', lift: '#cfd8e6', border: '#d8b8ea', text: '#ffffff', halo: 'rgba(14,17,16,.85)', waterText: '#d5f0fb', shadow: '#000000', light: '#ffffff', building: 'rgba(0,0,0,0)', relief: 0 }
};
const name = (lang: string) => ['coalesce', ['get', `name:${lang}`], ['get', 'name:latin'], ['get', 'name']];
const R = ['Noto Sans Regular'], B = ['Noto Sans Bold'], I = ['Noto Sans Italic'];
const lin = (...s: (number | string)[]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];

export function style(look: Look, lang: string, feet: boolean, bike: boolean): StyleSpecification {
  const c = LOOKS[look === 'official' ? 'topo' : look], T = (color = c.text, w = 1.4) => ({ 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': w });
  const v = (id: string, type: string, layer: string, o: object): any => ({ id, type, source: 'v', 'source-layer': layer, ...o });
  const cls = (...x: string[]) => ['match', ['get', 'class'], x, true, false];
  const pathFilter: any = ['all', cls('path'), ['!=', ['get', 'subclass'], 'platform']];
  const paved: any = ['==', ['get', 'surface'], 'paved'], un: any = ['==', ['get', 'surface'], 'unpaved'], solid: any = { 'line-join': 'round', 'line-cap': 'round' };
  const layers: any[] = [
    { id: 'bg', type: 'background', paint: { 'background-color': c.land } },
    ...(look === 'aerial' ? [{ id: 'aerial', type: 'raster', source: 'a', paint: { 'raster-fade-duration': 150 } }] : []),
    v('built', 'fill', 'landuse', { filter: cls('residential', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': c.built } }),
    v('grass', 'fill', 'landcover', { filter: cls('grass', 'farmland', 'wetland'), paint: { 'fill-color': c.grass } }),
    v('sand', 'fill', 'landcover', { filter: cls('sand'), paint: { 'fill-color': c.sand } }),
    v('rock', 'fill', 'landcover', { filter: cls('rock'), paint: { 'fill-color': c.rock } }),
    v('wood', 'fill', 'landcover', { filter: cls('wood'), paint: { 'fill-color': c.wood } }),
    v('ice', 'fill', 'landcover', { filter: cls('ice'), paint: { 'fill-color': c.ice } }),
    ...(c.relief ? [{ id: 'relief', type: 'hillshade', source: 'd', paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 7, c.relief * .7, 13, c.relief, 16, c.relief * .6], 'hillshade-shadow-color': c.shadow, 'hillshade-highlight-color': c.light, 'hillshade-accent-color': c.shadow, 'hillshade-illumination-direction': 320 } }] : []),
    v('park', 'line', 'park', { minzoom: 9, paint: { 'line-color': c.park, 'line-width': 2.5, 'line-opacity': .55 } }),
    v('water', 'fill', 'water', { paint: { 'fill-color': c.water } }),
    v('shore', 'line', 'water', { minzoom: 11, paint: { 'line-color': c.waterLine, 'line-width': .8 } }),
    v('stream', 'line', 'waterway', { minzoom: 10, paint: { 'line-color': c.waterLine, 'line-width': lin(10, .5, 14, 1.4, 17, 4) } }),
    { id: 'contour', type: 'line', source: 'c', 'source-layer': 'contours', minzoom: 11, paint: { 'line-color': c.contour, 'line-opacity': ['match', ['get', 'level'], 1, .8, .42], 'line-width': ['match', ['get', 'level'], 1, 1.1, .6] } },
    v('building', 'fill', 'building', { minzoom: 14, paint: { 'fill-color': c.building } }),
    v('border', 'line', 'boundary', { filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': c.border, 'line-width': ['match', ['get', 'admin_level'], 2, 2, 1], 'line-dasharray': [4, 2], 'line-opacity': .7 } }),
    v('road-edge', 'line', 'transportation', { minzoom: 9, filter: cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': c.roadEdge, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 9, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 2.6, 1], 14, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 8, ['secondary', 'tertiary'], 6.5, 4.4], 18, 22] } }),
    v('road', 'line', 'transportation', { minzoom: 9, filter: cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], c.major, c.road], 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 9, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 1.6, .5], 14, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 6, ['secondary', 'tertiary'], 4.8, 3], 18, 18] } }),
    // the ground shows everywhere on the map: solid is paved, dashed is gravel, dotted is a path
    v('road-unpaved', 'line', 'transportation', { minzoom: 12, filter: ['all', cls('tertiary', 'minor', 'service'), un], layout: { 'line-join': 'round' }, paint: { 'line-color': c.track, 'line-width': lin(12, .8, 15, 2.2), 'line-dasharray': [4, 2.4] } }),
    v('rail', 'line', 'transportation', { minzoom: 10, filter: cls('rail', 'transit'), paint: { 'line-color': c.rail, 'line-width': 1.4, 'line-dasharray': [5, 2] } }),
    v('lift', 'line', 'transportation', { minzoom: 11, filter: cls('aerialway'), paint: { 'line-color': c.lift, 'line-width': 1.6, 'line-dasharray': [1, 2] } }),
    v('track-edge', 'line', 'transportation', { minzoom: 11, filter: cls('track'), layout: { 'line-join': 'round' }, paint: { 'line-color': c.pathEdge, 'line-width': lin(11, 1.6, 15, 5), 'line-opacity': .85 } }),
    v('track-paved', 'line', 'transportation', { minzoom: 11, filter: ['all', cls('track'), paved], layout: solid, paint: { 'line-color': c.track, 'line-width': lin(11, .8, 15, 2.4) } }),
    v('track', 'line', 'transportation', { minzoom: 11, filter: ['all', cls('track'), ['!', paved]], layout: { 'line-join': 'round' }, paint: { 'line-color': c.track, 'line-width': lin(11, .8, 15, 2.4), 'line-dasharray': [4, 2.4] } }),
    v('path-edge', 'line', 'transportation', { minzoom: 11.5, filter: pathFilter, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': c.pathEdge, 'line-width': lin(12, 2, 16, 5.5), 'line-opacity': .9 } }),
    v('path-paved', 'line', 'transportation', { minzoom: 11.5, filter: ['all', pathFilter, paved], layout: solid, paint: { 'line-color': bike ? c.lift : c.path, 'line-width': lin(12, .9, 16, 2.4) } }),
    v('path', 'line', 'transportation', { minzoom: 11.5, filter: ['all', pathFilter, ['!', paved]], layout: solid, paint: { 'line-color': bike ? ['case', ['any', ['==', ['get', 'subclass'], 'cycleway'], ['match', ['get', 'bicycle'], ['designated', 'yes'], true, false], ['has', 'mtb_scale']], c.lift, c.path] : c.path, 'line-width': lin(12, 1.2, 16, 3), 'line-dasharray': [.5, 2.1] } }),
    { id: 'contour-text', type: 'symbol', source: 'c', 'source-layer': 'contours', minzoom: 13, filter: ['==', ['get', 'level'], 1], layout: { 'symbol-placement': 'line', 'text-field': ['to-string', ['get', 'ele']], 'text-font': R, 'text-size': 10.5, 'symbol-spacing': 320 }, paint: T(c.contourText, 1.2) },
    v('stream-text', 'symbol', 'waterway', { minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': name(lang), 'text-font': I, 'text-size': 11, 'symbol-spacing': 420 }, paint: T(c.waterText) }),
    v('water-text', 'symbol', 'water_name', { minzoom: 9, layout: { 'text-field': name(lang), 'text-font': I, 'text-size': lin(9, 11, 15, 15), 'text-max-width': 7 }, paint: T(c.waterText) }),
    v('way-text', 'symbol', 'transportation_name', { minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': ['case', cls('path', 'track'), ['coalesce', ['get', 'ref'], name(lang)], name(lang)], 'text-font': R, 'text-size': 11.5, 'symbol-spacing': 340 }, paint: T() }),
    v('peak', 'symbol', 'mountain_peak', { minzoom: 9, filter: ['match', ['get', 'class'], ['peak', 'volcano', 'saddle'], true, false], layout: { 'symbol-sort-key': ['get', 'rank'], 'text-field': ['step', ['zoom'], ['case', ['<=', ['coalesce', ['get', 'rank'], 9], 2], ['format', '▲\n', { 'font-scale': .7 }, name(lang), {}, '\n', {}, ['to-string', ['coalesce', ['get', feet ? 'ele_ft' : 'ele'], '']], { 'font-scale': .9 }], ''], 11.5, ['format', ['match', ['get', 'class'], 'saddle', ')(', '▲'], { 'font-scale': .7 }, '\n', {}, ['coalesce', name(lang), ''], {}, '\n', {}, ['to-string', ['coalesce', ['get', feet ? 'ele_ft' : 'ele'], '']], { 'font-scale': .9 }]], 'text-font': B, 'text-size': lin(9, 10.5, 14, 13), 'text-max-width': 7, 'text-line-height': 1.1, 'text-padding': 4 }, paint: T() }),
    v('place', 'symbol', 'place', { filter: ['match', ['get', 'class'], ['city', 'town', 'village', 'hamlet'], true, false], layout: { 'symbol-sort-key': ['get', 'rank'], 'text-field': name(lang), 'text-font': B, 'text-size': ['interpolate', ['linear'], ['zoom'], 6, ['match', ['get', 'class'], 'city', 13, 10], 14, ['match', ['get', 'class'], 'city', 24, 'town', 19, 'village', 15, 12.5]], 'text-max-width': 8 }, paint: T(c.text, 1.8) }),
    v('country', 'symbol', 'place', { maxzoom: 7, filter: cls('country'), layout: { 'text-field': name(lang), 'text-font': B, 'text-size': 14 }, paint: T(c.text, 1.8) })
  ];
  // above everything of our own, so that shows only where there is no official map
  if (look === 'official') layers.push({ id: 'official', type: 'raster', source: 'o', minzoom: 8, paint: { 'raster-fade-duration': 150 } });
  const cont = (thresholds: Record<number, number[]>) => demSource.contourProtocolUrl({ multiplier: feet ? 3.28084 : 1, thresholds, contourLayer: 'contours', elevationKey: 'ele', levelKey: 'level', overzoom: 1 });
  return {
    version: 8, glyphs: 'pp://g/{fontstack}/{range}.pbf',
    sources: {
      v: { type: 'vector', tiles: ['pp://v/{z}/{x}/{y}'], maxzoom: VEC_MAX, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/">OpenMapTiles</a>' },
      d: { type: 'raster-dem', tiles: ['pp://d/{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 512, maxzoom: DEM_MAX, attribution: '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>' },
      c: { type: 'vector', tiles: [cont(feet ? { 11: [400, 2000], 12: [200, 1000], 13: [100, 500], 15: [40, 200] } : { 11: [100, 500], 12: [50, 250], 13: [20, 100], 15: [10, 100] })], maxzoom: 15 },
      ...(look === 'aerial' ? { a: { type: 'raster' as const, tiles: ['pp://a/{z}/{x}/{y}'], tileSize: 256, maxzoom: 18 } } : {}),
      ...(look === 'official' ? { o: { type: 'raster' as const, tiles: ['pp://o/{z}/{x}/{y}'], tileSize: 256, minzoom: 9, maxzoom: 18 } } : {})
    },
    layers: layers as LayerSpecification[]
  };
}
/** Colours used for our own lines and pins on top of every map look. */
export const INK = '#0e1110', TRACK = '#c8371f';
