import { towpath } from './towpath29';
import type { Project } from './local';
import { subject, readings } from './direction';

const ease = (x: number) => {
  const v = Math.min(1, Math.max(0,x));
  return v*v*(3-2*v);
};
const tau = Math.PI*2;

// All art uses local vector paths. No invented place labels, mileage or prices.
export function directedFrame(g:CanvasRenderingContext2D,p:Project,w:number,h:number,i:number,u:number) {
  const family = subject(p.idea);
  if (!family || p.style !== 'Explainer' || p.source) return false;
  const canal = p.idea === 'Canal towpath';
  const atlas = family === 'atlas', car = family === 'garage';
  const night = atlas ? '#072b2f' : car ? '#101723' : '#391d1b';
  const light = atlas ? '#fff4dc' : car ? '#f6f8fb' : '#ffead1';
  const accent = atlas ? '#ffd78e' : car ? '#ff7751' : '#eeb27d';
  const wide = w>h, square = w===h;
  const t=i+u, enter=ease(u/.14), leave=ease((1-u)/.11);
  const centre=wide?w*.703:w*.476;
  const face=car?'bold 1px Arial, sans-serif':atlas?'1px Georgia, serif':'italic 1px Georgia, serif';
  g.save();
  const wash=g.createRadialGradient(w*(wide?.27:.45),h*.4,15,w*.44,h*.4,h*.69);
  wash.addColorStop(0,atlas?'#235957':car?'#293c52':'#814130');
  wash.addColorStop(1,night);
  g.fillStyle=wash;g.fillRect(0,0,w,h);
  g.lineCap='round';g.lineJoin='round';g.textAlign='center';g.textBaseline='middle';
  function ink(col:string,weight:number) {g.lineWidth=weight;g.strokeStyle=col;g.stroke()}
  function line(x:number,y:number,X:number,Y:number,col=accent,stroke=2) {
    g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);ink(col,stroke);
  }
  function ring(x:number,y:number,r:number,col:string,weight=2,a=0,b=tau) {
    g.beginPath();g.arc(x,y,r,a,b);ink(col,weight);
  }
  function text(s:string,x:number,y:number,max:number,size:number,f:string,col:string) {
    const words=s.trim().split(/\s+/);
    let rows:string[]=[];
    for(;size>=16;size--) {
      g.font=f.replace('1px',size+'px');rows=[];
      let row='';
      for(const word of words) {
        if(g.measureText(row+' '+word).width>max && row){rows.push(row);row=''}
        for(const ch of Array.from(word)){
          if(g.measureText(row+ch).width>max && row){rows.push(row);row=''}
          row+=ch;
        }
        row+=' ';
      }
      if(row)rows.push(row.trim());
      if(rows.length<=3 && size*rows.length<=(square?115:205))break;
    }
    g.fillStyle=col;
    rows.forEach((s,n)=>g.fillText(s.trim(),x,y+(n-(rows.length-1)/2)*size*1.16,max));
  }
  const x=wide?333:343, y=wide?355:square?288:523;
  g.save();g.translate(x,y);
  const scale=(square?.61:wide?.89:1)*(1+.022*Math.sin(t*2));
  g.scale(scale,scale);
  if(canal){ towpath(g,i,u); }else if(atlas){
    // A schematic survey, with continuous contours and a route drawn across three beats.
    g.save();g.beginPath();g.arc(0,0,231,0,tau);g.clip();
    for(let k=-5;k<=5;k++){
      line(k*52,-250,k*52,250,'#c9e9cb25',1);
      line(-250,k*52,250,k*52,'#c9e9cb25',1);
    }
    for(let j=0;j<17;j++){
      g.beginPath();
      for(let k=0;k<=160;k++){
        const a=tau*k/160,r=38+j*19+16*Math.cos(3*a+t*.39)+8*Math.sin(7*a);
        g.lineTo(r*Math.cos(a)-120+14*t,r*.68*Math.sin(a)-99);
      }
      ink('#b0dbb058',1.6);
    }
    const route=(v:number)=>[v*480-240,94-190*v+48*Math.sin(7*v)];
    if (/\b(canals?|towpath)\b/i.test(p.idea+' '+p.words[1])) {
      g.beginPath();
      for(let j=0;j<=100;j++){
        const [X,Y]=route(j/100);g.lineTo(X,Y-53);
      }
      ink('#98cac2',58);ink('#246981',53);
      for(let j=0;j<28;j++){
        const v=(j+t*.7)%28/28,[a,b]=route(v),[c,d]=route(v+.014);
        const offset=-53+9*Math.sin(j*3.8);
        line(a,b+offset,c,d+offset,'#c9eae8a8',1.6);
      }
    }
    const progress=.16+.82*t/3;
    for(let j=0;j<=100;j++){
      const [X,Y]=route(j/100);
      if(j===0)g.beginPath();
      g.lineTo(X,Y);
    }
    g.setLineDash([3,10]);ink(light,2);g.setLineDash([]);
    g.beginPath();
    for(let j=0;j<=100;j++){
      const [X,Y]=route(progress*j/100);g.lineTo(X,Y);
    }
    ink(accent,5);
    const [X,Y]=route(progress);
    ring(X,Y,8,light,6);ring(X,Y,16+5*Math.sin(t*7),accent);
    if(/\brail(?:way|road)?\b|station/i.test(p.idea)){
      for(let j=1;j<38;j++){
        const v=j/38,[a,b]=route(v),angle=Math.atan2(-190+336*Math.cos(7*v),480);
        const dx=Math.sin(angle)*10,dy=Math.cos(angle)*10;
        line(a-dx,b+dy,a+dx,b-dy,light,2);
      }
    }
    g.restore();ring(0,0,233,accent);ring(0,0,244,'#ffd78e66',1);
    for(let k=0;k<48;k++){
      const a=tau*k/48,r=k%4?238:232;
      line(r*Math.cos(a),r*Math.sin(a),244*Math.cos(a),244*Math.sin(a),accent,1.4);
    }
  }else if(car){
    // Instrument sweep resolves into a stationary wheel. No synthetic readings.
    const a0=tau*.39;
    ring(0,0,215,'#081218',25);
    ring(0,0,202,'#7891a5',3);
    ring(0,0,227,accent,6,a0,a0+tau*(.12+.86*ease(t/3)));
    for(let j=0;j<61;j++){
      const a=a0+.72*tau*j/60,r=j%5?182:164;
      line(r*Math.cos(a),r*Math.sin(a),193*Math.cos(a),193*Math.sin(a),j>49?accent:light,j%5?2:5);
    }
    const wheel=ease((t-1.82)/.52);
    g.save();g.rotate(1.1*wheel);
    for(let j=0;j<5;j++){
      g.rotate(tau/5);line(0,0,0,132*wheel,'#8c9cae',15);
    }
    g.restore();
    ring(0,0,135,'#b1c8dd',3+10*wheel);
    const pair=readings(p);
    const travel=ease((t-1.19)/.59);
    const amount=pair?(pair.fall?1-travel:travel):.5+.14*Math.sin(t*3);
    const angle=a0+tau*.71*(.18+.64*amount);
    line(0,0,153*(1-wheel)*Math.cos(angle),153*(1-wheel)*Math.sin(angle),accent,8);
    ring(0,0,20,night,30);ring(0,0,26,light,3);
    if(pair && i===1){
      g.save();
      g.globalAlpha=enter*leave*(1-Math.max(0,1-Math.abs(travel-.5)*5));
      g.fillStyle=night;
      g.fillRect(-105,46,210,60);
      text(travel<.5?pair.start:pair.finish,0,77,190,48,'bold 1px monospace',light);
      g.restore();
    }
    for(let j=-2;j<=2;j++)line(j*37-10,244,j*37+4,222,accent,6);
  }else{
    // Overhead ceramic cup, pouring stream and expanding milk rosette.
    g.fillStyle='#29120e';g.beginPath();g.ellipse(-10,30,224,213,0,0,tau);g.fill();
    ring(0,0,218,accent,4);ring(0,0,206,'#ffcf9d66',2);
    g.save();g.rotate(-.46+.05*Math.sin(t*2));
    ring(167,0,47,light,25);
    const crema=g.createRadialGradient(-28,19,16,0,0,162);
    crema.addColorStop(0,'#773316');crema.addColorStop(.87,'#ae5523');crema.addColorStop(1,'#e7964c');
    g.fillStyle=crema;g.beginPath();g.arc(0,0,161,0,tau);g.fill();ink(light,20);
    g.rotate(-.45+.2*t);
    const pour=ease((t-.25)/1.9);
    for(let j=0;j<10;j++){
      const a=ease((pour-j*.083)/.21);
      if(!a)continue;
      const yy=89-j*17;
      for(const sign of [-1,1]){
        g.beginPath();g.moveTo(0,yy);
        g.bezierCurveTo(sign*(146-j*8)*a,yy-9,sign*89*a,yy-89,0,yy-8);
        g.fillStyle=j%2?'#ffdfac':light;g.fill();
      }
    }
    if(pour>.78)line(0,-81,0,-81+192*ease((pour-.78)/.22),light,6);
    g.restore();
    const stream=Math.sin(Math.PI*ease(t/2.24));
    if(stream>0)line(160,-235,20*Math.sin(t*8),68-75*t,light,18*stream);
  }
  g.restore();
  const cy=wide?360:square?552:931;
  const max=wide?500:559;
  const top=wide?151:square?90:165;
  if (!canal) text(p.idea,centre,top,max,Math.min(32,Math.floor(1070/Math.max(1,p.idea.length))),'bold 1px Arial, sans-serif',accent);
  const alpha=(i===0?.85+.15*enter:enter)*(i===2?1:leave);
  g.globalAlpha=alpha;
  const extent=(wide?136:108)*alpha;
  line(centre-extent,cy-(square?76:127),centre+extent,cy-(square?76:127),accent,2);
  text(p.words[i]||'',centre,cy+18*(1-enter)-14*(1-leave),max,square?44:63,face,light);
  g.restore();
  return true;
}
