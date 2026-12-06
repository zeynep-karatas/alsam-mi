import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export async function persistSharedImage(
  sourcePath: string,
  originalName?: string
): Promise<string> {
  if (Platform.OS === 'web') return sourcePath;

  try {
    const normalizedSource = sourcePath.startsWith('file://') || sourcePath.startsWith('content://')
      ? sourcePath
      : `file://${sourcePath}`;

    const imagesDir = new Directory(Paths.document, 'shared-images');
    if (!imagesDir.exists) {
      imagesDir.create({ intermediates: true, idempotent: true });
    }

    const extMatch = (originalName || sourcePath).match(/\.(jpg|jpeg|png|webp|heic)$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.jpg';
    const fileName = `shot_${Date.now()}${ext}`;
    const destFile = new File(imagesDir, fileName);

    const srcFile = new File(normalizedSource);
    await srcFile.copy(destFile);
    return destFile.uri;
  } catch {
    return sourcePath.startsWith('file://') || sourcePath.startsWith('content://')
      ? sourcePath
      : `file://${sourcePath}`;
  }
}
