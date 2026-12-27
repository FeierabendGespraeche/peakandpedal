import { useEffect } from 'preact/hooks';
import * as db from '../lib/db';
import type { Message } from '../types';
import { Empty, Head, Page, Btn } from '../ui/kit';
import { Icon, type IconName } from '../ui/icons';
import { go } from '../ui/nav';
import { t } from '../lib/i18n';
import { day, time } from '../lib/units';
import { inbox, loadInbox, readAll } from '../data/upkeep';
import * as plan from './planner';

const IC: Record<Message['kind'], IconName> = { storm: 'storm', route: 'plan', update: 'sync', tour: 'tours', closure: 'warn', info: 'info' };
export async function openLink(l?: string) { if (!l) return; const [k, id] = l.split(':'); if (k === 'plan') { const r = await db.get('routes', id); if (r) { plan.open(r); go({ id: 'plan' }); } } else if (k === 'tour') { if (await db.get('tours', id)) go({ id: 'tour', tour: id }); } else if (k === 'maps') go({ id: 'maps' }); }
export function InboxPage() {
  useEffect(() => () => { readAll(); }, []); const xs = inbox.value;
  return <Page><Head /><div class="body"><h1>{t('inbox.title')}</h1>{!xs.length ? <Empty icon="bell">{t('inbox.empty')}</Empty> : <><ul class="inbox">{xs.map((m) => <li class={`${m.read ? '' : 'un'} ${m.kind}`} key={m.id}><button type="button" onClick={() => openLink(m.link)}><i class="ric"><Icon n={IC[m.kind]} s={20} /></i><span class="rt"><b>{m.title}</b><em>{m.body}</em><small>{day(m.t, { day: 'numeric', month: 'long' })}, {time(m.t)}</small></span></button></li>)}</ul><Btn kind="plain" onClick={async () => { await db.clear('messages'); await loadInbox(); }}>{t('inbox.clear')}</Btn></>}</div></Page>;
}
