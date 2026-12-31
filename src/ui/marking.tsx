import { useEffect, useRef, useState } from 'preact/hooks';
import type { Place } from '../types';
import { facts, title } from '../screens/Place';
import * as plan from '../screens/planner';
import { t } from '../lib/i18n';
import { placeState } from '../map/main';
import { Btn, Round } from './kit';
import { Icon } from './icons';
import { KindChips } from './parts';
import { go, overlay } from './nav';

/** Picks a place for the way, or lets go of it again. */
export const MarkBtn = ({ p }: { p: Place }) => { const on = plan.isMarked(p.id); return <Round icon="mark" kind="ghost" label={`${t(on ? 'off.marked' : 'off.mark')}: ${title(p)}`} pressed={on} onClick={() => plan.toggleMark(p)} />; };
/** The map while picking: every tap on a pin takes the place along or leaves it. The route underneath stays as it is. */
export function MarkMode() {
  const xs = plan.marks.value, was = useRef(xs), [last, setLast] = useState<Place | null>(null), close = () => { const from = plan.marking.value; plan.marking.value = ''; if (from === 'offline') go({ id: 'offline' }); };
  // the pins of the route let taps through, so that the hut at the end can be picked too
  useEffect(() => { overlay.value = close; document.documentElement.classList.add('picking'); return () => { overlay.value = null; document.documentElement.classList.remove('picking'); }; }, []);
  useEffect(() => { const a = was.current; was.current = xs; setLast(xs.length > a.length ? xs[xs.length - 1] : a.find((m) => !xs.includes(m)) ?? null); }, [xs]);
  const on = !!last && plan.isMarked(last.id);
  return <div class="over marking"><div class="top"><p class="hint big" role="status"><Icon n="mark" s={18} />{t('off.pickHint')}</p></div><KindChips />{placeState.value && placeState.value !== 'loading' && <p class="hint">{t(placeState.value === 'far' ? 'map.closer' : 'map.placesFail')}</p>}{placeState.value === 'loading' && <p class="hint"><i class="spin" />{t('loading')}</p>}
    <div class="bottom"><div class="card pickc"><span class="pt" aria-live="polite"><b>{last ? title(last) : `${t('off.marks')}: ${xs.length}`}</b><em>{last ? [t(on ? 'off.marked' : 'off.unmarked'), ...facts(last).slice(0, 1), `${t('off.marks')}: ${xs.length}`].join(' · ') : t('off.pickSub')}</em></span><Btn onClick={close}>{t('off.done')}</Btn></div></div></div>;
}
