export function candidates(sound: boolean) {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function' ||
    typeof MediaStream === 'undefined' ||
    typeof HTMLCanvasElement.prototype.captureStream !== 'function'
  )
    return [];
  return [
    sound ? 'video/mp4;codecs=avc1.42E01F,mp4a.40.2' : 'video/mp4;codecs=avc1.42E01F',
    'video/mp4',
    sound ? 'video/webm;codecs=vp8,opus' : 'video/webm;codecs=vp8',
    'video/webm',
  ].filter((t) => MediaRecorder.isTypeSupported(t));
}
export function makeRecorder(stream: MediaStream, rate: number) {
  for (const mimeType of candidates(stream.getAudioTracks().length > 0)) {
    try {
      return new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: rate,
        audioBitsPerSecond: 128000,
      });
    } catch {
      /* A type probe can succeed before the device allocates an encoder. */
    }
  }
  throw Error(
    'Recording is unavailable for this combination. Try a shorter clip or another browser.',
  );
}
export async function container(blob: Blob) {
  const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const ext =
    String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp'
      ? 'mp4'
      : bytes.slice(0, 4).join('.') === '26.69.223.163'
        ? 'webm'
        : null;
  const reported = blob.type.split(';')[0].trim().toLowerCase();
  if (!ext || (reported && reported !== 'video/' + ext))
    throw Error('The recording format could not be verified. Try another browser.');
  return ext;
}
