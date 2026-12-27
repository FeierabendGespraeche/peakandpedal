import { readBackup, type Result } from '../lib/backup';
import { locked } from '../lib/seal';
import { t } from '../lib/i18n';
import { ask } from './nav';

/** Reads a backup and asks for its password until it fits. Null when the person cancels. */
export async function restore(buf: ArrayBuffer): Promise<Result | null> {
  if (!locked(buf)) return readBackup(buf);
  for (let error: string | undefined; ;) {
    const pw = await ask({ title: t('backup.open'), text: t('backup.openText'), secret: 'old', error, ok: t('data.import') }); if (!pw) return null;
    try { return await readBackup(buf, pw); } catch (e: any) { if (e?.message !== 'backup.wrong') throw e; error = t('backup.wrong'); }
  }
}
