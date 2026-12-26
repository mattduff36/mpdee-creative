import type { Network } from './local';
export async function fingerprint(bytes:Uint8Array){
  const hash=await crypto.subtle.digest('SHA-256',bytes as BufferSource);
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
export function manualLog(revision:string,networks:Network[]){
  if(!/^[a-f0-9]{64}$/.test(revision))throw Error('Invalid revision');
  const fields='revision,channel,native_post_id,native_url,posted_utc,hours_after_post,observed_utc,source,views,reach,average_watch_seconds,completion_percent,interactions,clicks';
  return [fields,...networks.flatMap(n=>[24,48,72].map(hour=>
    [revision,n,'','','',hour,'','manual','','','','','',''].join(',')))].join('\r\n')+'\r\n';
}
