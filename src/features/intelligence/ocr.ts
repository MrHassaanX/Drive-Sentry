import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';
import * as Picker from 'expo-image-picker';
import * as Documents from 'expo-document-picker';
import { Platform } from 'react-native';
import { maximumAttachmentBytes, verifiedExtension } from '../ownership/attachmentType';
import { completePumpScan, parsePumpDisplay, reviewPumpScans } from './pumpDisplay';

const engine = requireOptionalNativeModule<{
  recognize(uri: string): Promise<string>;
  recognizePumpDisplay?(uri: string): Promise<string[]>;
}>('DriveSentryOcr');
export const nativeOcrAvailable = !!engine;

export async function chooseReceipt(source: 'camera' | 'gallery' | 'files', cropPumpDisplay = false) {
  if (source === 'files') {
    const result = await Documents.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: Platform.OS !== 'android',
    });
    return result.canceled ? undefined : result.assets[0];
  }
  if (source === 'camera' && !(await Picker.requestCameraPermissionsAsync()).granted) {
    throw Error('Allow camera access to take a photo, or choose an existing image.');
  }
  const options: Picker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: cropPumpDisplay };
  const result = await (source === 'camera' ? Picker.launchCameraAsync(options) : Picker.launchImageLibraryAsync(options));
  if (result.canceled) return;
  const image = result.assets[0];
  const name = (cropPumpDisplay ? image.uri.split('/').at(-1) : image.fileName) ?? image.uri.split('/').at(-1) ?? '';
  return { name, uri: image.uri, size: image.fileSize, mimeType: image.mimeType, lastModified: 0 };
}

export async function validateReceiptImage(uri: string, name: string) {
  const file = new File(uri);
  if (!file.exists || !file.size || file.size > maximumAttachmentBytes) throw Error('Choose a readable image no larger than 20 MB.');
  const handle = file.open();
  try {
    if (verifiedExtension(name, await handle.readBytes(12)) === 'pdf') throw Error('Unsupported receipt image.');
  } catch {
    throw Error('Choose a valid JPEG, PNG or WebP receipt image.');
  } finally { handle.close(); }
  return file;
}

export async function recognizeText(uri: string) {
  if (!engine) throw Error('On-device OCR is available in the DriveSentry native build. You can review and save manually here.');
  const text = (await engine.recognize(uri)).trim();
  if (!text) throw Error('No readable text was found. Try a sharper image or enter the details manually.');
  return text.slice(0, 24_000);
}

export const recognizeReceipt = recognizeText;

export async function recognizePumpPhoto(uri: string) {
  const original = await recognizeText(uri).catch(() => '');
  const initial = parsePumpDisplay(original);
  const retries = completePumpScan(initial) ? [] : await engine?.recognizePumpDisplay?.(uri).catch(() => []) ?? [];
  const texts = [original, ...retries.map(value => value.trim().slice(0, 24_000))];
  if (!texts.some(Boolean)) throw Error('No readable text was found. Try cropping closer or enter the details manually.');
  return { text: texts.filter(Boolean).join('\n\n'), result: reviewPumpScans([initial, ...texts.slice(1).map(parsePumpDisplay)]) };
}
