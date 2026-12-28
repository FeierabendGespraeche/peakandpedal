import { useEffect, useRef, useState } from 'preact/hooks';
import { mainMap } from '../map/main';
import { placeOf, search, searchStored, type Hit } from '../data/search';
import { dist } from '../lib/geo';
import { lang, t } from '../lib/i18n';
import { Round } from './kit';
import { Icon } from './icons';
import { Drawing } from './picture';
import { overlay } from './nav';

/** Finds places, huts, addresses and coordinates by text. Fills the screen, for the map and for the points of a route. */
export function Search({ title, hint, onTake, onClose, onHere }: { title?: string; hint: string; onTake: (h: Hit) => void; onClose: () => void; onHere?: () => void }) {
  const [q, setQ] = useState(''), [hits, setHits] = useState<Hit[]>([]), [st, setSt] = useState<'' | 'busy' | 'none' | string>(''), [of, setOf] = useState(''), box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus(); overlay.value = onClose; return () => { overlay.value = null; }; }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); setSt(''); return; } const c = new AbortController(), x = setTimeout(async () => { setSt('busy'); const own = await searchStored(q); if (c.signal.aborted) return; setHits(own); const g = mainMap.value?.map.getCenter() ?? { lng: 13.8, lat: 47.3 };
      try { const r = await search(q, g, lang(), c.signal); if (c.signal.aborted) return; const all = [...own, ...r.filter((h) => !own.some((o) => o.name === h.name && dist(o, h) < 300))]; setHits(all); setOf(q); setSt(all.length ? '' : 'none'); } catch (e: any) { if (!c.signal.aborted) setSt(own.length ? '' : e?.message?.startsWith('net.') ? e.message : 'none'); } }, 300); return () => { clearTimeout(x); c.abort(); };
  }, [q]);
  // Enter takes the first hit only if the list belongs to the text in the field
  return <div class="search">{title && <h1>{title}</h1>}<form class="find" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0] && of === q) onTake(hits[0]); else box.current?.blur(); }}><Icon n="search" s={20} /><input ref={box} value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={hint} aria-label={title ? `${title}: ${hint}` : hint} enterkeyhint="search" autocomplete="off" /><Round icon="close" label={t('close')} onClick={onClose} /></form>
    <ul aria-live="polite">{onHere && !q && <li><button type="button" class="hr" onClick={onHere}><Icon n="locate" s={20} /><b>{t('plan.here')}</b></button></li>}{hits.map((h) => <li key={h.id}><button type="button" class="wd" onClick={() => onTake(h)}><Drawing p={placeOf(h)} /><span><b>{h.name}</b><em>{h.detail}</em></span></button></li>)}{st === 'busy' && !hits.length && <li class="wait"><i class="spin" />{t('loading')}</li>}{st && st !== 'busy' && <li class="wait">{t(st === 'none' ? 'map.noHits' : st)}</li>}</ul></div>;
}
