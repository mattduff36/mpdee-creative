// No media, file names, permissions, account or publication settings.
const fingerprint=async(file:File)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
export async function orderFile(still:File,clip:File,reverse:boolean){
 if(!still.size||still.size>6*1048576||!clip.size||clip.size>160*1048576)throw Error('Check both original files.')
 return JSON.stringify({format:'studio-order-1',photo:await fingerprint(still),video:await fingerprint(clip),reverse})
}
export async function reopen(file:File,still:File,clip:File){
 if(file.size>512||!file.size)throw Error('Choose a Studio shot order file.')
 const text=await file.text()
 let parsed
 try{parsed=JSON.parse(text)}catch{throw Error('Choose a Studio shot order file.')}
 if(typeof parsed?.reverse!=='boolean'||parsed.format!=='studio-order-1')throw Error('Choose a Studio shot order file.')
 if(await orderFile(still,clip,parsed.reverse)!==text)throw Error('The order file or originals differ. Select the exact photo and video you used before.')
 return parsed.reverse as boolean
}
