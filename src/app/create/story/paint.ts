import {moment,type Beat,type Theme} from './timeline';
export type Film={rows:Beat[];theme:Theme;title:string;photos:ImageBitmap[];duration:number};
const ease=(t:number)=>{const s=Math.max(0,Math.min(1,t));return s*s*(3-2*s)};
const themes={
  'Field notes':['#09282b','#236261','#ffdb9b','Georgia,serif'],
  'Road test':['#080f1d','#203954','#ff8b58','Arial,sans-serif'],
  'At the table':['#331613','#85422a','#ffc58f','Georgia,serif'],
};
export function paint(canvas:HTMLCanvasElement,film:Film,t:number,video?:HTMLVideoElement){
  const g=canvas.getContext('2d',{alpha:false})!;
  const {rows,photos,duration,theme}=film;
  const {index,beat:b,visible}=moment(rows,t);
  const [ink,tint,accent,face]=themes[theme];
  const cream='#fffaec',car=theme==='Road test',food=theme==='At the table';
  const length=b.end-b.start;
  const intro=ease((t-b.start+.1)/Math.min(.42,length*.28));
  const outro=ease(((rows[index+1]?.start??duration)-t)/Math.min(.31,length*.24));
  const opacity=intro*outro;
  g.save();g.fillStyle=ink;g.fillRect(0,0,720,1280);
  if(video && video.readyState>=2 && video.videoWidth){
    const s=Math.max(720/video.videoWidth,1280/video.videoHeight);
    const a=s*video.videoWidth,h=s*video.videoHeight;
    g.drawImage(video,(720-a)/2,(1280-h)/2,a,h);
    const grad=g.createLinearGradient(0,0,0,1280);
    for(const [y,v] of [[0,'ed'],[.28,'95'],[.5,'3a'],[.68,'b9'],[.72,'ec'],[1,'ff']] as const)
      grad.addColorStop(y,ink+v);
    g.fillStyle=grad;g.fillRect(0,0,720,1280);
  }else{
    const glow=g.createRadialGradient(350+110*Math.sin(t*.36),513,6,340,548,656);
    glow.addColorStop(0,tint);glow.addColorStop(1,ink);g.fillStyle=glow;g.fillRect(0,0,720,1280);
    g.lineWidth=1.7;g.strokeStyle=accent+'45';
    for(let k=0;k<22;k++){
      g.beginPath();
      if(car){const x=(k*70+t*26)%1540-800;g.moveTo(x,810);g.lineTo(x+600,255)}
      else if(food){g.arc(335,530,60+k*13, k*.4+t*.13, k*.4+t*.13+3.6)}
      else for(let x=0;x<=720;x+=10)g.lineTo(x,385+15*k+Math.sin(x/95+k*.08+t*.35)*59+Math.cos(x/47+t*.43)*16);
      g.stroke();
    }
  }
  g.textAlign='center';g.textBaseline='middle';
  function type(str:string,y:number,size:number,maxLines:number,width:number,font:string,colour:string){
    if(!str.trim())return;
    const words=str.trim().split(/\s+/);let lines:string[]=[];
    for(;size>=15;size--){
      g.font=font.replace('SIZE',size+'px');lines=[];let line='';
      for(const word of words){
        if(line&&g.measureText(line+' '+word).width>width){lines.push(line);line=''}
        if(line)line+=' ';
        for(const c of word){
          if(line&&g.measureText(line+c).width>width){lines.push(line);line=''}
          line+=c;
        }
      }
      if(line)lines.push(line);
      if(lines.length<=maxLines)break;
    }
    g.fillStyle=colour;
    lines.forEach((line,j)=>g.fillText(line,340,y+(j-(lines.length-1)/2)*size*1.14,width));
  }
  const display=(food?'italic ':car?'bold ':'')+'SIZE '+face;
  const years=b.text.match(/\b(?:1[6789]|20)\d{2}\b/);
  const amount=b.text.match(/£\d+(?:\.\d+)?/);
  const label=b.heading.trim()||years?.[0]||amount?.[0]||'';
  const photo=b.photo ? photos[b.photo-1] : undefined;
  const endFade=ease((duration-t)/.48);
  g.globalAlpha=endFade;
  type(film.title,146,34,2,544,display,cream);
  g.fillStyle=accent;g.fillRect(340-96*ease((t+.14)/.7),206,192*ease((t+.14)/.7),2);
  if(b.line&&video&&!photo){
    const [x,y,right,bottom]=b.line.map((n,j)=>n*(j%2?12.8:7.2));
    const travel=ease((t-b.start)/Math.min(1.6,length*.62));
    const a=x+(right-x)*travel,h=y+(bottom-y)*travel;
    g.save();g.globalAlpha=opacity;
    g.lineCap='round';g.shadowBlur=5;g.shadowColor='#07161f';
    g.beginPath();g.moveTo(x,y);g.lineTo(a,h);
    g.lineWidth=7;g.strokeStyle=ink;g.stroke();
    g.lineWidth=4;g.strokeStyle=accent;g.stroke();
    g.beginPath();g.arc(a,h,8,0,2*Math.PI);g.fillStyle=accent;g.fill();
    g.restore();
  }
  const comparison=car&&video&&!photo&&/\bfrom (\d{1,3},\d{3}) to (\d{1,3},\d{3})\b/i.exec(b.text);
  if(comparison){
    const change=ease(((t-b.start)/length-.44)/.16);
    g.globalAlpha=opacity;g.fillStyle=ink+'ea';g.fillRect(92,444,496,190);
    type('EXAMPLE  /  MILES',487,23,1,420,'bold SIZE Arial',accent);
    g.save();g.beginPath();g.rect(94,510,490,120);g.clip();
    const sign=Number(comparison[1].replace(',',''))>Number(comparison[2].replace(',',''))?1:-1;
    type(comparison[1],567+sign*change*125,83,1,420,'bold SIZE monospace',cream);
    type(comparison[2],567-sign*(1-change)*125,83,1,420,'bold SIZE monospace',cream);
    g.restore();
  }else if(photo){
    let first=index,last=index;
    while(first>0&&rows[first-1].photo===b.photo)first--;
    while(last+1<rows.length&&rows[last+1].photo===b.photo)last++;
    const start=rows[first].start,end=rows[last+1]?.start??duration;
    const a=ease((t-start+.04)/.38)*ease((end-t)/.39);
    const scale=Math.min(528/photo.width,420/photo.height)*(.964+.036*ease((t-start)/(end-start)));
    const w=photo.width*scale,h=photo.height*scale;
    const top=560-h/2+(1-a)*32;
    g.globalAlpha=a;
    g.fillStyle=cream;g.fillRect(330-w/2-10,top-10,w+20,h+20);
    g.drawImage(photo,330-w/2,top,w,h);
    if(b.credit.trim()){
      g.fillStyle=ink+'f0';g.fillRect(55,788,570,52);
      type(b.credit,814,22,2,545,'SIZE Arial',cream);
    }
    g.globalAlpha=opacity;
    type(label,277,53,2,550,display,accent);
  }else if(label&&video&&!years&&!amount){
    g.globalAlpha=opacity;
    g.shadowColor='#000';g.shadowBlur=12;
    type(label,290+(1-intro)*26,58,2,545,display,cream);
    g.shadowBlur=0;
  }else if(label){
    g.globalAlpha=opacity;
    type(label,519+(1-intro)*46,label.length<7?150:78,3,555,display,cream);
    g.fillStyle=accent;g.fillRect(340-145*opacity,709,290*opacity,3);
  }
  if(visible){
    const a=ease((t-b.start+.025)/Math.min(.15,length*.18))*ease((b.end-t)/Math.min(.1,length*.14));
    g.globalAlpha=a;
    const central=!video&&!photo&&!label;
    if(b.accent){
      const width=196*ease((t-b.start)/Math.min(.45,length*.4));
      g.fillStyle=accent;
      g.fillRect(340-width/2,central?760:1060,width,5);
    }
    type(b.text,(central?575:946)+(1-a)*(b.accent?40:14),central?58:39,central?5:4,544,central?display:'bold SIZE Arial',cream);
  }
  g.restore();
}
