/** Original canal travel-poster plates. Coordinates relative to directedFrame's art centre. */
export function towpath(g: CanvasRenderingContext2D, i: number, u: number) {
  const ink = '#112e32', paper = '#fff2cc', path = '#edbd70', sky = '#ffdfac';
  const water = '#197184', foam = '#82ceca', vermilion = '#bc422d';
  const tau = Math.PI * 2, sin = Math.sin;
  const ease = (t: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2;
  function rect(x: number, y: number, w: number, h: number, c: string) {
    g.fillStyle = c; g.fillRect(x,y,w,h);
  }
  function dot(x: number, y: number, r: number, c: string) {
    g.fillStyle = c; g.beginPath(); g.arc(x,y,r,0,tau); g.fill();
  }
  function line(x: number,y: number,a: number,b: number,width: number,c: string) {
    g.strokeStyle = c; g.lineWidth = width;
    g.beginPath(); g.moveTo(x,y); g.lineTo(a,b); g.stroke();
  }
  function shape(d: string, c: string) {
    g.fillStyle = c; g.fill(new Path2D(d));
  }
  // The arch is a common framing device across all three shots.
  g.save();
  const arch = new Path2D('M-300 244V-66C-300-398 300-398 300-66V244Z');
  g.clip(arch);
  if (i === 0) {
    // Survey view. Follow the line of the bank past a moored narrowboat.
    rect(-310,-330,620,600,'#689469');
    g.save(); g.translate(0,115*u);
    const bank = new Path2D('M-110-490 C-110-225 97-143 62 3 S-64 171-58 287');
    function stripe(c: string, width: number) {
      g.strokeStyle = c; g.lineWidth = width; g.stroke(bank);
    }
    g.save(); g.translate(164,0); stripe('#345d52',88); stripe(path,69); g.restore();
    stripe(ink,233); stripe(water,218);
    g.save(); g.translate(-229,0);
    for(let n=0;n<9;n++){
      const x=36*sin(n*3), y=80*n-395;
      dot(x+8,y+9,42,'#325945'); dot(x,y,39,'#417259'); dot(x-10,y-11,22,'#8fa660');
    }
    g.restore();
    for(let n=0;n<22;n++){
      const y=n*28-380, x=55*Math.cos((y+44)*.01)+21*sin(n*4.8);
      line(x,y,x+2,y+10,3,foam);
    }
    g.save(); g.translate(50,-59); g.rotate(-.14);
    shape('M0-114 Q38-88 34-52 L34 84 Q0 110-34 84 L-34-52 Q-38-88 0-114',ink);
    rect(-27,-66,54,138,paper); rect(-23,-58,46,121,vermilion);
    rect(-18,-48,36,32,ink); rect(-18,24,36,31,path);
    dot(8,2,8,ink); g.restore();
    // Only the landward path lights up. The opposite bank remains green.
    g.translate(164,0);
    g.setLineDash([12,20]); g.lineDashOffset=-32*u*3;
    stripe(ink,5); g.restore();
  } else {
    const modern = i === 2, phase = u*tau*4;
    // Side elevation. A tracking camera keeps both ends of the towline in view.
    rect(-310,-330,620,600,modern?'#a1d8cd':sky);
    const sun = modern ? 98 : -85;
    dot(sun,-179,69,modern?paper:'#ef8e51');
    shape('M-310-85 Q-129-207 43-96 T310-151 V60 H-310Z','#91a471');
    g.save(); g.translate(-u*52,0);
    for(let n=0;n<10;n++){
      const x=n*82-340,y=-44-26*sin(2*n);
      rect(x-4,y,8,110,'#345d52'); dot(x,y,32,'#547951'); dot(x-9,y-8,18,'#749050');
    }
    g.restore();
    rect(-310,6,620,61,'#708844'); rect(-310,22,620,28,path);
    rect(-310,59,620,17,ink); rect(-310,76,620,200,water);
    for(let n=0;n<65;n++){
      const x=((n*79+700-43*u)%700)-365, y=86+n*59%153;
      line(x,y,x+14+9*sin(n+u*6),y,3,n%4===0?foam:'#428f98');
    }
    const drift = (u-.5)*62;
    const bx = modern ? 205-420*u : -124+drift, by = 158+sin(phase*.5)*2;
    const hx = 122+drift;
    if(!modern) {
      g.save(); g.translate(hx,31);
      shape('M-43-56 Q-95-75-93 1 Q-73-4-71-24 L-43-41Z','#422720');
      for (const side of [-1,1]) {
        for (const front of [-1,1]) {
          const x=front*34, a=phase+side*Math.PI/2+front*.55;
          const knee=x+sin(a)*10-front*7, foot=x+sin(a-.55)*19;
          const col=side<0?'#43261d':'#87442c', y=2-9*Math.max(0,Math.cos(a-.55));
          line(x,-41,knee,-21,11,col); line(knee,-21,foot,y,8,col);
          line(foot-1,y,foot+6,y,6,ink);
        }
      }
      shape('M-48-41 Q-67-76-22-69 L19-69 Q36-111 58-97 L79-62 Q78-49 65-53 L47-67 Q51-24 12-29 L-29-30Z','#924728');
      shape('M6-69 Q33-109 47-95 L51-110 L57-93 Q35-96 25-66Z','#44251d');
      dot(57,-82,3,paper); line(30,-76,41,-44,10,ink); line(30,-76,41,-44,4,path);
      g.restore();
      // Endpoints share drift and the boat's bob. Never let the rope float free.
      line(bx+74,by-63,hx+36,-26,10,ink);
      line(bx+74,by-63,hx+36,-26,5,paper);
    } else {
      for (const k of [0,1]) {
        g.save(); g.translate(-135+219*u+64*k,35); g.scale(k?.83:1,k?.83:1);
        const swing=sin(phase+.5+k*2)*18;
        for(const s of [-1,1])line(0,-41,s*swing,0,10,ink);
        line(0,-71,0,-41,27,k?ink:vermilion);
        line(0,-65,-swing,-41,9,k?path:'#762721');
        dot(2,-93,12,'#89462e'); dot(0,-99,11,ink); line(1,-99,16,-99,5,ink);
        g.restore();
      }
    }
    g.save(); g.translate(bx,by); if(modern)g.scale(-1,1);
    line(-157,6,-65,6,5,foam); line(-176,15,-104,15,3,paper);
    rect(-102,-55,117,38,vermilion); rect(-108,-60,127,7,paper);
    rect(-87,-78,12,18,ink); rect(-91,-81,20,6,ink);
    for(let j=0;j<3;j++) {dot(-78+j*34,-38,11,path);dot(-78+j*34,-38,7,ink)}
    rect(70,-64,8,48,ink);
    shape('M-128-23 H76 L123-37 Q113 1 79 1 H-110Z',ink);
    line(-124,-22,77,-22,5,path); line(77,-22,120,-35,5,path);
    g.restore();
    if(!modern) {
      // Brief glint runs from the boat to the harness, tracing the tension.
      const v=ease((u-.18)/.51);
      if(v>0&&v<1)dot((bx+74)*(1-v)+(hx+36)*v,(by-63)*(1-v)-26*v,7,'#ffe887');
    }
  }
  g.strokeStyle=paper; g.lineWidth=7; g.stroke(arch); g.restore();
}
