import { draw, formats, type Project } from './local';
import { silentMp4 } from './silentMp4';

// Render time-addressable graphics and approved local photo crops. Camera clips and supplied
// sound must stay on the synchronised media pipeline.
export async function frames(
  canvas: HTMLCanvasElement,
  p: Project,
  bitrate: number,
  signal: AbortSignal,
  update: (percent: number) => void,
  photos?: ImageBitmap,
) {
  if (
    p.source ||
    typeof VideoEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined' ||
    !VideoEncoder.isConfigSupported
  )
    return null;
  const [width, height] = formats[p.ratio];
  const ms = Math.round((p.end - p.start) * 1000);
  if (!Number.isFinite(ms) || ms < 1000 || ms > 60000) return null;
  const count = Math.round((ms * 30) / 1000);
  const stamp = (i: number) => Math.round((i * ms * 1000) / count);
  const config: VideoEncoderConfig = {
    codec: 'avc1.42E01F',
    width,
    height,
    bitrate,
    framerate: 30,
    latencyMode: 'realtime',
    avc: { format: 'avc' },
  };
  const samples: ArrayBuffer[] = [],
    keys: number[] = [];
  let init: Uint8Array | undefined;
  let encoder: VideoEncoder | undefined;
  let failed = false,
    bytes = 0,
    overflow = false;
  const deadline = performance.now() + 90000;
  const cancelled = () => signal.aborted || document.hidden;
  const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 4));
  function check() {
    if (cancelled() || failed || performance.now() > deadline) throw Error('Encoder stopped');
  }
  try {
    if (!(await VideoEncoder.isConfigSupported(config)).supported) return null;
    check();
    encoder = new VideoEncoder({
      error: () => {
        failed = true;
      },
      output: (chunk, meta) => {
        if (failed) return;
        const description = meta?.decoderConfig?.description;
        if (description) {
          const data = ArrayBuffer.isView(description)
            ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
            : new Uint8Array(description);
          if (init && (data.length !== init.length || data.some((v, i) => v !== init![i]))) {
            failed = true;
            return;
          }
          init = data.slice();
        }
        bytes += chunk.byteLength;
        if (bytes > 32 * 1048576 - 65536) {
          overflow = true;
          failed = true;
          return;
        }
        if (!chunk.byteLength || chunk.timestamp !== stamp(samples.length)) {
          failed = true;
          return;
        }
        const buffer = new ArrayBuffer(chunk.byteLength);
        chunk.copyTo(buffer);
        samples.push(buffer);
        if (chunk.type === 'key') keys.push(samples.length);
      },
    });
    encoder.configure(config);
    for (let i = 0; i < count; i++) {
      check();
      while (encoder.encodeQueueSize >= 4) {
        await pause();
        check();
      }
      draw(canvas, p, stamp(i) / 1000000, undefined, photos);
      const frame = new VideoFrame(canvas, {
        timestamp: stamp(i),
        duration: stamp(i + 1) - stamp(i),
      });
      try {
        encoder.encode(frame, { keyFrame: i % 60 === 0 });
      } finally {
        frame.close();
      }
      if (i % 5 === 0) {
        update(Math.floor((i * 100) / count));
        await pause();
      }
    }
    let finished = false;
    encoder.flush().then(
      () => {
        finished = true;
      },
      () => {
        failed = true;
      },
    );
    while (!finished) {
      await pause();
      check();
    }
    check();
    if (samples.length !== count || !init) return null;
    return silentMp4(width, height, ms, init, samples, keys);
  } catch {
    if (cancelled()) throw Error('Stopped. No video downloaded.');
    if (overflow)
      throw Error('Recording stopped at 32 MiB. Trim the clip or select smaller export.');
    return null;
  } finally {
    if (encoder && encoder.state !== 'closed') encoder.close();
  }
}
