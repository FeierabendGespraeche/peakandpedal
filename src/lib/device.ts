import { Capacitor, registerPlugin } from '@capacitor/core';
import { settings } from './settings';
import { voice, t } from './i18n';

/** Thin wrappers around the phone. Every call may fail quietly: none of them is needed to keep recording. */
export const native = () => Capacitor.isNativePlatform();
export const platform = () => Capacitor.getPlatform();
const FreeSpace = registerPlugin<{ get(): Promise<{ bytes: number }> }>('FreeSpace');
/** Bytes left on the phone. In a browser, what it grants this site. */
export async function freeSpace(): Promise<number | undefined> { try { if (native()) return (await FreeSpace.get()).bytes; const e = await navigator.storage.estimate(); return e.quota === undefined ? undefined : Math.max(0, e.quota - (e.usage ?? 0)); } catch { return undefined; } }
export async function speak(text: string) { try { const { TextToSpeech, QueueStrategy } = await import('@capacitor-community/text-to-speech'); await TextToSpeech.speak({ text: text.replace(/\u00a0/g, ' '), lang: voice(), rate: 1, category: 'playback', queueStrategy: QueueStrategy.Flush }); } catch { /* no voice installed */ } }
export async function buzz(n = 1) { try { const { Haptics } = await import('@capacitor/haptics'); for (let i = 0; i < n; i++) { await Haptics.vibrate({ duration: 220 }); if (i < n - 1) await new Promise((r) => setTimeout(r, 380)); } } catch { /* no motor */ } }
export async function askNotify(): Promise<boolean> { try { const { LocalNotifications } = await import('@capacitor/local-notifications'); let p = await LocalNotifications.checkPermissions(); if (p.display === 'prompt' || p.display === 'prompt-with-rationale') p = await LocalNotifications.requestPermissions(); return p.display === 'granted'; } catch { return false; } }
export async function notify(o: { id: number; title: string; body: string; at?: Date; link?: string }) { try { const { LocalNotifications } = await import('@capacitor/local-notifications'); if ((await LocalNotifications.checkPermissions()).display !== 'granted') return; await LocalNotifications.schedule({ notifications: [{ id: o.id, title: o.title, body: o.body, channelId: 'tour', extra: { link: o.link }, ...(o.at ? { schedule: { at: o.at, allowWhileIdle: true } } : {}) }] }); } catch { /* not available */ } }
export async function cancelNotify(...ids: number[]) { try { const { LocalNotifications } = await import('@capacitor/local-notifications'); await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) }); } catch { /* nothing planned */ } }
export async function awake(on: boolean) { try { const { KeepAwake } = await import('@capacitor-community/keep-awake'); on ? await KeepAwake.keepAwake() : await KeepAwake.allowSleep(); } catch { /* not supported */ } }
export async function openUrl(url: string) { if (native()) { const { Browser } = await import('@capacitor/browser'); await Browser.open({ url }); } else window.open(url, '_blank', 'noopener'); }

const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** Hands files to the share sheet: Garmin Connect, Wahoo, Komoot, mail, cloud drives. On the web it downloads. */
export async function shareFiles(files: { name: string; blob: Blob }[], title: string, text = ''): Promise<boolean> {
  if (native()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem'), { Share } = await import('@capacitor/share'), uris: string[] = [];
    await Filesystem.rmdir({ path: 'share', directory: Directory.Cache, recursive: true }).catch(() => undefined); // nothing from the last time stays behind
    for (const f of files) { const step = 3 * 256 * 1024; let first = true; for (let o = 0; o < Math.max(1, f.blob.size); o += step) { const data = await b64(f.blob.slice(o, o + step)); if (first) { uris.push((await Filesystem.writeFile({ path: `share/${f.name}`, data, directory: Directory.Cache, recursive: true })).uri); first = false; } else await Filesystem.appendFile({ path: `share/${f.name}`, data, directory: Directory.Cache }); } }
    try { await Share.share({ title, text: text || undefined, files: uris, dialogTitle: title }); return true; } catch (e: any) { if (/cancel/i.test(e?.message ?? '')) return false; throw e; }
  }
  const fs = files.map((f) => new File([f.blob], f.name, { type: f.blob.type })); if (navigator.canShare?.({ files: fs }) && /Mobi|Android/i.test(navigator.userAgent)) { try { await navigator.share({ files: fs, title, text }); return true; } catch (e: any) { if (e?.name === 'AbortError') return false; } }
  for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f.blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); } return true;
}
export async function shareText(text: string, title: string): Promise<'shared' | 'copied' | 'none'> {
  try { if (native()) { const { Share } = await import('@capacitor/share'); await Share.share({ text, title, dialogTitle: title }); return 'shared'; } if (navigator.share) { await navigator.share({ text, title }); return 'shared'; } } catch (e: any) { if (e?.name === 'AbortError' || /cancel/i.test(e?.message ?? '')) return 'none'; }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'none'; }
}
export const call = (n: string) => { location.href = `tel:${n.replace(/[^\d+]/g, '')}`; };
export const sms = (nums: string[], body: string) => { const to = nums.map((n) => n.replace(/[^\d+]/g, '')).join(','); location.href = platform() === 'ios' ? `sms:${nums.length > 1 ? '/open?addresses=' : ''}${to}&body=${encodeURIComponent(body)}` : `sms:${to}?body=${encodeURIComponent(body)}`; };
export async function prepareChannels() { if (platform() !== 'android') return; try { const { LocalNotifications } = await import('@capacitor/local-notifications'); await LocalNotifications.createChannel({ id: 'tour', name: t('app.channel'), importance: 4, visibility: 1, vibration: true }); } catch { /* old Android */ } }
export const textScale = () => settings.value.text === 'large' ? 1.15 : 1;
