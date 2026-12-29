import {validSeries,type Series} from './seriesEvidence';
import { z } from 'zod';
import { inspectFile, Project } from './local';
export type Assets = { video?: File; image?: File; voice?: File };
export type Take = { draft: Project; assets: Assets };
const enc = new TextEncoder(),
  max = 16 * 1048576;
const bad = () => Error('Invalid or damaged project. Use an original Studio .mpdee file.');
const entry = z
  .object({
    kind: z.enum(['video', 'image', 'voice']),
    mime: z.enum([
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'image/png',
      'image/jpeg',
      'audio/wav',
    ]),
    size: z.number().int().positive().max(max),
  })
  .strict();
const short = z.string().max(64),
  net = z.enum(['YouTube', 'Instagram', 'Facebook', 'TikTok']);
const manifest = z
  .object({
    version: z.literal(1),
    assets: z.array(entry).max(2),
    project: z
      .object({
        title: short,
        idea: z.string().max(44),
        kind: z.enum(['Tutorial', 'Before and after', 'Announcement']),
        colour: z.string().regex(/^#[0-9a-f]{6}$/i),
        secondary: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
        style: z.enum(['Sunset', 'Orbit', 'Pulse', 'Explainer', 'Showcase', 'Dispatch', 'Shopfront', 'Dressing', 'Detour', 'Task lamp', 'Quarters','Brand','Brand photos']),
        words: z.array(short).length(3),
        ratio: z.enum(['Vertical', 'Landscape', 'Square']),
        fit: z.enum(['Fit', 'Fill']),
        start: z.number().nonnegative(),
        end: z.number().max(60),
        source: z.boolean(),
        network: net,
        notes: z.record(net, z.string().max(600)),
      })
      .strict()
      .refine(
        (p) => p.end - p.start >= 1 && net.options.every((k) => typeof p.notes[k] === 'string'),
      ),
  })
  .strict();
const ext = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'audio/wav': 'wav',
  'image/png': 'png',
  'image/jpeg': 'jpg',
};
export async function picture(f: File) {
  if (f.size > 6 * 1048576 || !['image/jpeg', 'image/png'].includes(f.type))
    throw Error('Choose a PNG or JPEG up to 6 MiB.');
  const v = new DataView(await f.slice(0, 65536).arrayBuffer());
  let w = 0,
    h = 0;
  if (
    f.type === 'image/png' &&
    v.byteLength >= 24 &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(12) === 0x49484452
  ) {
    w = v.getUint32(16);
    h = v.getUint32(20);
  }
  if (f.type === 'image/jpeg' && v.byteLength > 12 && v.getUint16(0) === 0xffd8) {
    for (let n = 2; n + 9 < v.byteLength && v.getUint8(n) === 255;) {
      const marker = v.getUint8(n + 1),
        len = v.getUint16(n + 2);
      if ([192, 193, 194].includes(marker)) {
        h = v.getUint16(n + 5);
        w = v.getUint16(n + 7);
        break;
      }
      if (len < 2 || marker === 218) break;
      n += 2 + len;
    }
  }
  if (!w || !h || w * h > 8294400 || Math.max(w, h) > 4096)
    throw Error('Use a valid PNG or JPEG up to 8 megapixels and 4096 pixels per side.');
  const bitmap = await createImageBitmap(f);
  if (bitmap.width * bitmap.height > 8294400) {
    bitmap.close();
    throw bad();
  }
  return bitmap;
}
async function check(a: Assets, p: Project) {
  if (!!a.video !== p.source || (a.video && (a.image || a.voice)))
    throw Error('Reattach the original clip before saving.');
  if (a.video) {
    await inspectFile(a.video);
    const v = document.createElement('video'),
      url = URL.createObjectURL(a.video);
    try {
      await new Promise<void>((ok, no) => {
        const timer = setTimeout(() => no(bad()), 10000);
        v.onloadeddata = () => {
          clearTimeout(timer);
          ok();
        };
        v.onerror = () => {
          clearTimeout(timer);
          no(bad());
        };
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.src = url;
      });
      if (
        !Number.isFinite(v.duration) ||
        v.duration > 60.05 ||
        p.end > v.duration + 0.001 ||
        !v.videoWidth ||
        !v.videoHeight ||
        v.videoWidth * v.videoHeight > 2073600
      )
        throw bad();
    } finally {
      v.removeAttribute('src');
      v.load();
      URL.revokeObjectURL(url);
    }
  }
  if(p.style==='Brand photos'&&!a.image)throw Error('Restore your photo archive or choose numbered graphics.');
  if(a.image){
    const bm=await picture(a.image)
    try{if(p.style==='Brand photos'&&(bm.width!==960||bm.height!==2880))throw bad()}finally{bm.close()}
  }
  if (a.voice) {
    const f = a.voice,
      v = new DataView(await f.slice(0, 44).arrayBuffer());
    if (
      f.type !== 'audio/wav' ||
      f.size > 12 * 1048576 ||
      v.byteLength < 44 ||
      v.getUint32(0) !== 0x52494646 ||
      v.getUint32(8) !== 0x57415645 ||
      v.getUint32(12) !== 0x666d7420 ||
      v.getUint16(20, true) !== 1 ||
      v.getUint16(34, true) !== 16 ||
      ![1, 2].includes(v.getUint16(22, true)) ||
      v.getUint32(24, true) > 48000 ||
      v.getUint32(24, true) < 8000
    )
      throw bad();
    const audio = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await f.arrayBuffer());
    if (audio.duration > 60 || audio.numberOfChannels > 2) throw bad();
  }
}
async function hash(b: ArrayBuffer) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', b));
}
function envelope({draft, assets}: Take) {
  const { id, history, ...project } = draft;
  void id;
  void history;
  const parts = Object.entries(assets).filter((x): x is [string, File] => !!x[1]);
  const header = enc.encode(
    JSON.stringify({
      version: 1,
      project,
      assets: parts.map(([kind, f]) => ({
        kind,
        size: f.size,
        mime: kind === 'voice' ? 'audio/wav' : f.type || 'video/quicktime',
      })),
    }),
  );
  const bytes = parts.reduce((n,[,file]) => n + file.size, 0) + 12 + header.length + 32;
  return {header, parts, fits: header.length <= 16384 && bytes <= max};
}
export function backupFits(take: Take) {
  return envelope(take).fits;
}
export async function pack(take: Take) {
  if(take.draft.style==='Brand photos'&&!take.assets.image)throw Error('Restore your photo archive before saving.');
  const {header, parts, fits} = envelope(take);
  if (!fits) throw Error('Backup exceeds the 16 MiB or edit detail limit. Keep original files and reduce the source size or project detail.');
  const size = new DataView(new ArrayBuffer(4));
  size.setUint32(0, header.length);
  const raw = new Blob(['MPDEE01!', size, header, ...parts.map((x) => x[1])]);
  if (raw.size + 32 > max || header.length > 16384)
    throw Error('Project archive exceeds 16 MiB. Keep the original files separately.');
  const bytes = await raw.arrayBuffer();
  return new Blob([bytes, new Uint8Array(await hash(bytes))]);
}
export async function unpack(blob: Blob) {
  if (blob.size < 48 || blob.size > max) throw bad();
  const raw = await blob.slice(0, -32).arrayBuffer(),
    len = new DataView(raw).getUint32(8);
  if ((await blob.slice(0, 8).text()) !== 'MPDEE01!' || len > 16384 || len + 12 > raw.byteLength)
    throw bad();
  const digest = await hash(raw),
    expected = new Uint8Array(await blob.slice(-32).arrayBuffer());
  if (digest.some((x, i) => expected[i] !== x)) throw bad();
  const data = manifest.safeParse(
    JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(raw, 12, len))),
  );
  if (!data.success) throw bad();
  const assets: Assets = {};
  let pos = 12 + len;
  for (const a of data.data.assets) {
    if (
      assets[a.kind] ||
      !a.mime.startsWith((a.kind === 'voice' ? 'audio' : a.kind) + '/') ||
      pos + a.size > raw.byteLength
    )
      throw bad();
    assets[a.kind] = new File([blob.slice(pos, pos + a.size)], 'source.' + ext[a.mime], {
      type: a.mime,
    });
    pos += a.size;
  }
  if (pos !== raw.byteLength) throw bad();
  const draft: Project = { ...data.data.project, id: '', history: [] };
  await check(assets, draft);
  return { draft, assets, digest: Array.from(digest).join('-') };
}
const name = 'mpdee-device-v1';
async function dbRun<T>(write: boolean, run: (s: IDBObjectStore, done: (v: T) => void) => void) {
  return new Promise<T>((resolve, reject) => {
    const r = indexedDB.open(name, 1);
    let stopped = false;
    r.onblocked = () => {
      stopped = true;
      reject(Error('Storage is busy. Close other Studio tabs, then try again or save an archive.'));
    };
    r.onupgradeneeded = () => {
      if(stopped){r.transaction?.abort();return}
      r.result.createObjectStore('media');
    };
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const db = r.result;
      if(stopped){db.close();return}
      db.onversionchange=()=>db.close();
      let tx:IDBTransaction;
      try{tx=db.transaction('media', write ? 'readwrite' : 'readonly')}
      catch{db.close();reject(Error('Device storage unavailable. Keep the originals.'));return}
      let value: T;
      tx.oncomplete = () => {
        db.close();
        resolve(value);
      };
      tx.onabort = () => {
        db.close();
        reject(Error('Device save interrupted or storage full. Existing copies are unchanged.'));
      };
      try {
        run(tx.objectStore('media'), (x) => {
          value = x;
        });
      } catch (e) {
        tx.abort();
        reject(e);
      }
    };
  });
}
async function slot(actor: string, id: string) {
  const tag = async (s: string) =>
    Array.from(await hash(enc.encode(s).buffer), (x) => x.toString(16).padStart(2, '0')).join('');
  return (await tag(actor)) + ':' + (id ? await tag(id) : '');
}
export async function erase(actor: string, id = '') {
  const prefix = await slot(actor, id);
  await dbRun<void>(true, (s) => {
    const list = s.getAllKeys();
    list.onsuccess = () =>
      list.result.forEach((k) => {
        if (String(k).startsWith(prefix)) s.delete(k);
      });
  });
}
export async function access(actor: string, id: string) {
  const res = await fetch('/api/creator', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op: 'device', actor, id }),
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error('Reopen the saved project and sign in again.');
  const { key } = await res.json();
  if (!/^[0-9a-f]{64}$/.test(key)) throw bad();
  const secret = await crypto.subtle.importKey(
    'raw',
    Uint8Array.from(key.match(/../g), (s: string) => parseInt(s, 16)),
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  );
  const label = await slot(actor, id);
  return {
    preferences: preferenceStore(secret,label,prefsSuffix,prefSchema),
    series: preferenceStore(secret,label,seriesSuffix,z.custom<Series>(validSeries)),
    async save(blob: Blob, replace: boolean) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: enc.encode(label) },
        secret,
        await blob.arrayBuffer(),
      );
      return dbRun<string>(true, (s, done) => {
        const list = s.getAllKeys();
        list.onsuccess = () => {
          const found = list.result.includes(label);
          if (found && !replace) {
            done('exists');
            return;
          }
          if (!found && list.result.filter(k=>!String(k).endsWith(prefsSuffix)&&!String(k).endsWith(seriesSuffix)).length >= 5) {
            done('full');
            return;
          }
          s.put({ iv, cipher }, label);
          done('saved');
        };
      });
    },
    async load() {
      const value = await dbRun<{ iv: Uint8Array<ArrayBuffer>; cipher: ArrayBuffer } | undefined>(
        false,
        (s, done) => {
          const entry = s.get(label);
          entry.onsuccess = () => done(entry.result);
        },
      );
      if (!value)
        throw Error(
          'No device copy here. It may have been cleared. Import your archive or reselect your media.',
        );
      if (
        !(value.cipher instanceof ArrayBuffer) ||
        value.cipher.byteLength > max + 16 ||
        value.iv?.length !== 12
      )
        throw bad();
      const raw = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: value.iv, additionalData: enc.encode(label) },
        secret,
        value.cipher,
      );
      return unpack(new Blob([raw]));
    },
  };
}

// The authenticated project device key stays inside access(). These records
// have separate authenticated labels and never consume a media slot.
const prefsSuffix = ':preferences:v1',seriesSuffix=':strategy:v1';
const prefSchema = z.array(z.tuple([
  z.string().max(512).refine(raw=>{
    try{
      const names=JSON.parse(raw);
      return Array.isArray(names) && names.length===2 && names.every(x=>typeof x==='string' && x===x.trim() && x.length<=40) &&
        names[0].length>0 && JSON.stringify(names)===raw;
    }catch{return false}
  }),
  z.object({
    mode:z.enum(['Work with me','You decide','Let me direct']),
    notes:z.array(z.string().max(64)).length(6),
  }).strict(),
])).min(1).max(20).refine(rows=>new Set(rows.map(([k])=>k)).size===rows.length);
type SealedPrefs={iv:Uint8Array<ArrayBuffer>;cipher:ArrayBuffer};
function preferenceStore<T>(secret:CryptoKey,project:string,suffix:string,schema:z.ZodType<T>){
  const label=project+suffix;
  const aad=enc.encode(label);
  const version=(iv:Uint8Array)=>Array.from(iv).join('-');
  function commit(next:SealedPrefs|null,expected:string,abort:AbortSignal){
    abort.throwIfAborted();
    return dbRun<string>(true,(s,done)=>{
      const cancel=()=>{try{s.transaction.abort()}catch{/* Already committed. */}};
      if(abort.aborted) return cancel();
      abort.addEventListener('abort',cancel,{once:true});
      const get=s.get(label);
      get.onsuccess=()=>{
        const current=get.result as SealedPrefs|undefined;
        if(current && (!(current.iv instanceof Uint8Array)||current.iv.length!==12))return cancel();
        if((current?version(current.iv):'')!==expected)return done('changed');
        if(!next){s.delete(label);done('');return}
        const keys=s.getAllKeys();
        keys.onsuccess=()=>{
          if(!current && keys.result.filter(k=>String(k).endsWith(suffix)).length>=20)return done('full');
          s.put(next,label);
          done(version(next.iv));
        };
      };
    });
  }
  return {
    async restore(){
      const value=await dbRun<SealedPrefs|undefined>(false,(s,done)=>{
        const get=s.get(label);
        get.onsuccess=()=>done(get.result);
      });
      if(!value)return null;
      const {iv,cipher}=value;
      if(!(iv instanceof Uint8Array)||iv.length!==12||!(cipher instanceof ArrayBuffer)||cipher.byteLength>65552)throw bad();
      try{
      const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},secret,cipher);
      return {revision:version(iv),rows:schema.parse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))};
      }catch{return {damaged:true as const,revision:version(iv)}}
    },
    async persist(rows:unknown,expected:string,abort:AbortSignal){
      const bytes=enc.encode(JSON.stringify(schema.parse(rows)));
      if(bytes.byteLength>65536)throw bad();
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},secret,bytes);
      return commit({iv,cipher},expected,abort);
    },
    remove:(expected:string,abort:AbortSignal)=>commit(null,expected,abort),
  };
}
