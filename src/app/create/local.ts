import { cuts, sceneAt } from './direction';
import {branded,brandFrame} from './brand';
import {illustrate} from './illustrations';
import { motion } from './motion';
export const formats = {
  Vertical: [720, 1280],
  Square: [720, 720],
  Landscape: [1280, 720],
} as const;
export const destinations = ['YouTube', 'Instagram', 'Facebook', 'TikTok'] as const;
export type Network = (typeof destinations)[number];
export type Project = {
  id: string;
  title: string;
  idea: string;
  kind: string;
  colour: string;
  secondary?: string;
  style: string;
  words: string[];
  ratio: keyof typeof formats;
  fit: string;
  start: number;
  end: number;
  notes: Record<Network, string>;
  network: Network;
  history: string[];
  source: boolean;
};
export function initial(): Project {
  return {
    id: '',
    title: 'Chase the last light',
    idea: 'Film a sunset',
    kind: 'Tutorial',
    colour: '#6df7cb',
    style: 'Sunset',
    words: ['Want softer light?', 'Film before the sun sets.', 'Lock the exposure and try again.'],
    ratio: 'Vertical',
    fit: 'Fit',
    start: 0,
    end: 12,
    network: 'YouTube',
    notes: { YouTube: '', Instagram: '', Facebook: '', TikTok: '' },
    history: [],
    source: false,
  };
}
export function storyboard(p: Project) {
  const idea = p.idea.trim();
  return p.kind === 'Before and after'
    ? ['Before: ' + idea, 'Change one thing.', 'After: show the difference.']
    : p.kind === 'Announcement'
      ? ['Introducing ' + idea, 'Here is what changed.', 'Try it and tell us what you think.']
      : ['How to ' + idea, 'Show the key step up close.', 'Try it yourself. What changed?'];
}
export async function inspectFile(file: File, storyboardOnly = false) {
  const limit = storyboardOnly ? 160 : 50;
  if (!file.size || file.size > limit * 1024 * 1024) throw Error(`Choose a video up to ${limit} MiB.`);
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (
    !(
      file.type === 'video/mp4' &&
      String.fromCharCode(...b.slice(4, 8)) === 'ftyp' &&
      /\.mp4$/i.test(file.name)
    ) &&
    !(
      (file.type === 'video/quicktime' || !file.type) &&
      /\.mov$/i.test(file.name) &&
      String.fromCharCode(...b.slice(4, 8)) === 'ftyp'
    ) &&
    !(
      file.type === 'video/webm' &&
      b.slice(0, 4).join('.') === '26.69.223.163' &&
      /\.webm$/i.test(file.name)
    )
  )
    throw Error('This file does not match a supported MP4, WebM or MOV video.');
}
export function cues(p: Project) {
  const bounds = cuts(p);
  const stamp = (t: number) =>
    new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace('.', ',');
  return p.words
    .map((s, i) => [
      stamp(bounds[i]),
      stamp(bounds[i+1]),
      s.trim(),
    ])
    .filter((a) => a[2])
    .map(([a, b, s], i) => [i + 1, a + ' --> ' + b, s].join('\n'))
    .join('\n\n');
}
export function draw(
  c: HTMLCanvasElement,
  p: Project,
  t: number,
  v?: HTMLVideoElement,
  still?: ImageBitmap,
) {
  const g = c.getContext('2d')!,
    [w, h] = formats[p.ratio];
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const phase = Math.max(0, Math.min(0.999999, t / (p.end - p.start)));
  const {i,u} = sceneAt(p,t);
  if(branded(p))return brandFrame(g,p,w,h,i,u,v,still)
  if (!v && !still && (illustrate(g,p,w,h,i,u) || motion(g, p, w, h, i, u))) return;
  const small = Math.min(w, h);
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#193050');
  bg.addColorStop(1, '#070e20');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (still) {
    const k = (p.fit === 'Fill' ? Math.max : Math.min)(w / still.width, h / still.height);
    g.drawImage(
      still,
      (w - still.width * k) / 2,
      (h - still.height * k) / 2,
      still.width * k,
      still.height * k,
    );
  } else if (v && v.readyState >= 2) {
    const scale = (p.fit === 'Fill' ? Math.max : Math.min)(w / v.videoWidth, h / v.videoHeight);
    const a = v.videoWidth * scale,
      b = v.videoHeight * scale;
    g.drawImage(v, (w - a) / 2, (h - b) / 2, a, b);
  } else {
    g.save();
    g.translate(w / 2, h * 0.4);
    g.strokeStyle = p.colour;
    g.fillStyle = p.colour;
    if (p.style === 'Sunset') {
      const sky = g.createLinearGradient(0, -h * 0.4, 0, h * 0.45);
      sky.addColorStop(0, '#293fa4');
      sky.addColorStop(0.62, '#f28878');
      sky.addColorStop(1, '#ffce90');
      g.fillStyle = sky;
      g.fillRect(-w / 2, -h * 0.4, w, h);
      g.fillStyle = '#ffe2a8';
      g.beginPath();
      g.arc(0, small * (phase * 0.3 - 0.12), small * 0.23, 0, Math.PI * 2);
      g.fill();
      ['#bd5773', '#533961', '#111f48'].forEach((shade, j) => {
        g.fillStyle = shade;
        g.beginPath();
        g.moveTo(-w / 2, h);
        for (let x = -w / 2; x <= w / 2; x += 2)
          g.lineTo(
            x,
            h * (0.1 + j * 0.07) + small * 0.09 * Math.sin((x / w) * 5 + phase * (j + 1) + j * 2),
          );
        g.lineTo(w / 2, h);
        g.fill();
      });
    } else if (p.style === 'Orbit') {
      for (let k = 0; k < 60; k++) {
        g.rotate(Math.PI / 30);
        g.globalAlpha = k / 60 <= phase ? 1 : 0.25;
        g.fillRect(-2, -small * 0.215, 4, k % 5 ? 10 : 21);
      }
      g.globalAlpha = 1;
      g.beginPath();
      g.lineWidth = 9;
      g.arc(0, 0, small * 0.234, -Math.PI / 2, phase * 2 * Math.PI - Math.PI / 2);
      g.stroke();
      g.font = 'bold 106px system-ui';
      g.fillText('0' + (i + 1), 0, 0);
    } else {
      for (let k = -9; k <= 9; k++) {
        const size = small * (0.08 + 0.21 * Math.abs(Math.sin(k * 0.48 + phase * 12)));
        g.fillRect(k * 26 - 8, -size / 2, 16, size);
      }
    }
    g.restore();
    g.fillStyle = '#fff';
    g.font = 'bold 40px system-ui';
    g.fillText(p.title, w / 2, h * 0.13, w * 0.8);
  }
  const portrait = h > w,
    capWidth = w * (portrait ? 0.7 : 0.78),
    center = w * (portrait ? 0.46 : 0.5);
  const words = p.words[i].trim().split(/\s+/),
    lines: string[] = [];
  g.font = 'bold 42px system-ui';
  let line = '';
  for (const word of words) {
    if (line && g.measureText(line + ' ' + word).width > capWidth) {
      lines.push(line);
      line = '';
    }
    if (line) line += ' ';
    for (const c of Array.from(word)) {
      if (g.measureText(line + c).width > capWidth) {
        lines.push(line);
        line = '';
      }
      line += c;
    }
  }
  if (line) lines.push(line);
  const y = h * (portrait ? 0.74 : 0.79) - 52 * lines.length + 8 * Math.pow(1 - u, 8);
  if (lines.length) {
    g.fillStyle = 'rgba(4,10,24,.9)';
    g.fillRect(center - capWidth / 2 - 16, y - 9, capWidth + 32, lines.length * 52 + 18);
    g.fillStyle = '#fff';
    lines.forEach((s, j) => g.fillText(s, center, y + 26 + j * 52, capWidth));
  }
  g.fillStyle = p.colour;
  g.fillRect(w * 0.075, h * 0.87, w * 0.85 * phase, 6);
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const enc = new TextEncoder();
const prefix = 'mpdee-local-v1.';
export async function unlock(name: string, password: string, create: boolean) {
  const slot = prefix + name.toLowerCase().trim();
  if (!/^[a-z0-9_-]{3,24}$/i.test(name) || password.length < 12)
    throw Error(
      'Use a 3–24 character workspace name with letters, digits, dash or underscore and at least 12 password characters.',
    );
  const current = localStorage.getItem(slot);
  if (create && current) throw Error('Choose another workspace name or unlock this one.');
  if (!create && !current) throw Error('No such workspace in this browser.');
  const record = current ? JSON.parse(current) : null;
  const salt = record ? new Uint8Array(record.salt) : crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const aad = enc.encode(slot);
  let projects: Project[] = [],
    snapshot = current;
  if (record) {
    try {
      projects = JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: new Uint8Array(record.iv), additionalData: aad },
            key,
            new Uint8Array(record.data),
          ),
        ),
      );
    } catch {
      throw Error('Cannot unlock this workspace. Check your passphrase.');
    }
  }
  const write = async (next: Project[] | null) => {
    if (next && next.length > 5) throw Error('Five drafts saved. Delete one first.');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: aad },
        key,
        enc.encode(JSON.stringify(next)),
      ),
    );
    if (localStorage.getItem(slot) !== snapshot)
      throw Error('Workspace changed in another tab. Lock and reopen it.');
    if (next === null) {
      localStorage.removeItem(slot);
      snapshot = null;
      return;
    }
    const value = JSON.stringify({
      iv: Array.from(iv),
      salt: Array.from(salt),
      data: Array.from(data),
    });
    localStorage.setItem(slot, value);
    snapshot = value;
  };
  if (create) await write([]);
  return { name, projects, write };
}
