import { signal } from '@preact/signals';
import type { Place } from '../types';
import type { Imported } from '../lib/formats';
import { explain } from '../lib/i18n';

export type Tab = 'map' | 'plan' | 'go' | 'tours' | 'more';
export type Page = { id: Tab } | { id: 'place'; place: Place } | { id: 'import'; file?: Imported } | { id: 'tour'; tour: string } | { id: 'fly'; tour: string } | { id: 'share'; tour?: string; route?: string } | { id: 'sos' } | { id: 'inbox' } | { id: 'data' } | { id: 'maps' } | { id: 'offline' } | { id: 'devices' } | { id: 'legal'; doc: 'privacy' | 'terms' | 'imprint' | 'help' } | { id: 'sources' };
const TABS = ['map', 'plan', 'go', 'tours', 'more'];
export const stack = signal<Page[]>([{ id: 'map' }]);
export const page = () => stack.value[stack.value.length - 1];
export const tabOf = (p: Page): p is { id: Tab } => TABS.includes(p.id);
export const go = (p: Page) => { stack.value = tabOf(p) ? p.id === 'map' ? [p] : [{ id: 'map' }, p] : [...stack.value, p]; };
export const replace = (p: Page) => { stack.value = [...stack.value.slice(0, -1), p]; };
/** Something open on top of a page, such as the search. Back closes it first. */
export const overlay = signal<(() => void) | null>(null);
/** Lowers a sheet that fills the screen. Back does that before it leaves the page. */
export const lower = signal<(() => void) | null>(null);
/** Returns false at the start page, so Android can close the app. */
export const back = (): boolean => { if (dialog.value) { closeDialog(null); return true; } if (overlay.value) { overlay.value(); return true; } if (lower.value) { lower.value(); return true; } if (stack.value.length < 2) return false; stack.value = stack.value.slice(0, -1); return true; };

export interface Toast { text: string; action?: string; run?: () => void }
export const toast = signal<Toast | null>(null); let timer: ReturnType<typeof setTimeout>;
export function say(text: string, action?: string, run?: () => void) { clearTimeout(timer); toast.value = { text, action, run }; timer = setTimeout(() => { toast.value = null; }, action ? 7000 : 4000); }
export const fail = (e: unknown) => say(explain(e));

export interface Dialog { title: string; text?: string; ok: string; danger?: boolean; input?: string; inputLabel?: string; second?: string; secret?: 'new' | 'old'; error?: string; done: (v: string | null) => void }
export const dialog = signal<Dialog | null>(null);
export const closeDialog = (v: string | null) => { const d = dialog.value; dialog.value = null; d?.done(v); };
/** Resolves to the text (or 'ok' / 'second'), or null when cancelled. */
export const ask = (d: Omit<Dialog, 'done'>) => new Promise<string | null>((done) => { dialog.value = { ...d, done }; });
