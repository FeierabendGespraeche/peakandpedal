export type LngLat = [number, number];
/** One point of a track. `t` is Unix time in ms, `h` heart rate. */
export interface TrackPoint { lng: number; lat: number; ele?: number; t?: number; h?: number; acc?: number; gap?: boolean }
export type Sport = 'hike' | 'run' | 'mtb' | 'gravel' | 'road' | 'ski';
export type PlaceKind = 'hut' | 'shelter' | 'water' | 'food' | 'transit' | 'peak' | 'view' | 'medical' | 'toilet' | 'camp' | 'bike' | 'nature' | 'guide';
export interface Place { id: string; kind: PlaceKind; lng: number; lat: number; name: string; ele?: number; tags: Record<string, string>; checked?: string }
/** Stretches of a line by ground: [metres from the start where it ends, kind]. */
export type Parts = [number, string][];
/** A marked trail. `fit` lists the sports it suits, best first; points arrive once it is opened. */
export interface Trail { id: string; name: string; ref?: string; kind: 'hiking' | 'running' | 'bicycle' | 'mtb' | 'ski'; network?: string; distance?: number; up?: number; down?: number; fit: Sport[]; points?: TrackPoint[]; parts?: Parts; /** Whose data it is, when not OpenStreetMap's. */ source?: string; note?: string; web?: string; noDogs?: boolean; /** A trail made of paths with the same name. */ ways?: number[]; /** It goes on beyond the part that was asked for. */ open?: boolean }
export interface Waypoint { lng: number; lat: number; name?: string; note?: string }
export type RouteOrigin = 'planned' | 'received' | 'trail' | 'tour';
/** Something on the way where one has to stop, push or carry. `at` and `len` in metres. */
export interface Hurdle { kind: 'chicane' | 'stile' | 'kissing' | 'gate' | 'steps' | 'push' | 'ford'; at: number; len?: number }
export interface Route {
  id: string; name: string; sport: Sport; points: TrackPoint[]; via: Waypoint[]; origin: RouteOrigin; source?: string; from?: string;
  created: number; updated: number; date?: string; note?: string; seen?: boolean; surface?: Record<string, number>; parts?: Parts; hurdles?: Hurdle[];
  /** Places picked by hand while planning. They come along offline, however far from the route they are. */
  marks?: Place[];
}
export interface Rest { start: number; end: number; lng: number; lat: number; kind: 'rest' | 'night' }
export interface PhotoMeta { id: string; tourId: string; t: number; lng?: number; lat?: number; at?: number; caption?: string; w?: number; h?: number }
export interface Tour {
  id: string; name: string; sport: Sport; points: TrackPoint[]; start: number; end: number; stats: TourStats; rests: Rest[]; routeId?: string;
  source: 'recorded' | 'import' | 'health' | 'strava'; sourceName?: string; note?: string; photoIds: string[]; mergedFrom?: string[];
}
export interface TourStats { distance: number; ascent: number; descent: number; moving: number; elapsed: number; paused: number; max?: number; min?: number; avgSpeed: number; maxSpeed: number; hrAvg?: number; hrMax?: number; kcal?: number }
export interface Message { id: string; kind: 'storm' | 'route' | 'update' | 'tour' | 'closure' | 'info'; title: string; body: string; t: number; read: boolean; link?: string }
export interface OfflineArea { id: string; name: string; bbox: [number, number, number, number]; minzoom: number; maxzoom: number; tiles: number; bytes: number; done: number; created: number; updated: number; status: 'loading' | 'ready' | 'error' | 'partial';
  /** A strip along a route instead of a rectangle: `line` with `strip` metres on both sides. */
  line?: LngLat[]; strip?: number; demzoom?: number; route?: string; pack?: Pack;
  places?: number; photos?: number; /** What could not be loaded, so nobody relies on it out there. */ missing?: Missing }
/** Which places a saved route takes along: all within `reach` metres, the marked ones, and pictures of them. */
export interface Pack { reach: number; marks: Place[]; photos: boolean }
export interface Missing { tiles: number; cells: number; photos: number }
