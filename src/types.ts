export type LngLat = [number, number];
/** One point of a track. `t` is Unix time in ms, `h` heart rate. */
export interface TrackPoint { lng: number; lat: number; ele?: number; t?: number; h?: number; acc?: number; gap?: boolean }
export type Sport = 'hike' | 'run' | 'mtb' | 'gravel' | 'road' | 'ski';
export type PlaceKind = 'hut' | 'shelter' | 'water' | 'food' | 'transit' | 'peak' | 'view' | 'medical';
export interface Place { id: string; kind: PlaceKind; lng: number; lat: number; name: string; ele?: number; tags: Record<string, string>; checked?: string }
export interface Trail { id: string; name: string; ref?: string; kind: 'hiking' | 'bicycle' | 'mtb'; network?: string; distance?: number; website?: string; lines: LngLat[][] }
export interface Waypoint { lng: number; lat: number; name?: string; note?: string }
export type RouteOrigin = 'planned' | 'received' | 'trail' | 'tour';
export interface Route {
  id: string; name: string; sport: Sport; points: TrackPoint[]; via: Waypoint[]; origin: RouteOrigin; source?: string; from?: string;
  created: number; updated: number; date?: string; note?: string; seen?: boolean; surface?: Record<string, number>;
}
export interface Rest { start: number; end: number; lng: number; lat: number; kind: 'rest' | 'night' }
export interface PhotoMeta { id: string; tourId: string; t: number; lng?: number; lat?: number; at?: number; caption?: string; w?: number; h?: number }
export interface Tour {
  id: string; name: string; sport: Sport; points: TrackPoint[]; start: number; end: number; stats: TourStats; rests: Rest[]; routeId?: string;
  source: 'recorded' | 'import' | 'health' | 'strava'; sourceName?: string; note?: string; photoIds: string[]; mergedFrom?: string[];
}
export interface TourStats { distance: number; ascent: number; descent: number; moving: number; elapsed: number; paused: number; max?: number; min?: number; avgSpeed: number; maxSpeed: number; hrAvg?: number; hrMax?: number; kcal?: number }
export interface Message { id: string; kind: 'storm' | 'route' | 'update' | 'tour' | 'closure' | 'info'; title: string; body: string; t: number; read: boolean; link?: string }
export interface OfflineArea { id: string; name: string; bbox: [number, number, number, number]; minzoom: number; maxzoom: number; tiles: number; bytes: number; done: number; created: number; updated: number; status: 'loading' | 'ready' | 'error' | 'partial' }
