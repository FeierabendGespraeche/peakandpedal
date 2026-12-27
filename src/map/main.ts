import { signal } from '@preact/signals';
import type { PMap } from './pmap';
import type { Place, Trail } from '../types';

/** The one large map that stays alive behind the Map, Plan and Go tabs. */
export const mainMap = signal<PMap | null>(null);
export const shown = signal<Place[]>([]);
export const picked = signal<Place | null>(null);
export const trail = signal<Trail | null>(null);
export const placeState = signal<'' | 'loading' | 'fail' | 'far'>('');
export const byId = (id?: string) => shown.value.find((p) => p.id === id);
