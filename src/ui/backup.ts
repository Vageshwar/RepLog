import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { toKey } from '@/domain/dates';

export async function shareBackup(text: string) {
  const file = new File(Paths.cache, `replog-backup-${toKey(new Date())}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your RepLog backup' });
}

/** False when the user backs out. Rejects with a readable message when the file is no good. */
export async function pickBackup(restore: (text: string) => Promise<void>): Promise<boolean> {
  // Any type: many Android file apps don't label .json files, which would grey them out.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return false;
  await restore(await new File(picked.assets[0].uri).text());
  return true;
}
