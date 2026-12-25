import type { Project } from './local';
export const modes = ['Explainer', 'Showcase', 'Dispatch'] as const;
export function motion(
  g: CanvasRenderingContext2D,
  p: Project,
  w: number,
  h: number,
  i: number,
  u: number,
) {
  const mode = modes.findIndex((m) => p.style === m);
  if (mode < 0) return false;
  const wide = w > h,
    s = Math.min(w, h),
    entry = 1 - Math.pow(1 - Math.min(1, u * 5), 4),
    t = i + u;
  const ink = '#10192d',
    paper = '#fff7e7',
    light = '#f7fbff',
    gold = '#ffbe62';
  const color = [
    ['#101c36', '#234264'],
    ['#160f26', '#502b62'],
    ['#2c1742', '#d75050'],
  ][mode];
  const bg = g.createLinearGradient(0, 0, w * 0.42, h);
  bg.addColorStop(0, color[0]);
  bg.addColorStop(1, color[1]);
  g.save();
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const rect = (x: number, y: number, a: number, b: number, r: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, a, b, r);
    g.fill();
  };
  const circle = (x: number, y: number, r: number, c: string) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  };
  const label = (str: string, x: number, y: number, size: number, c: string, max = 420) => {
    g.fillStyle = c;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold ' + size + 'px Arial';
    g.fillText(str, x, y, max);
  };
  const topic = (p.idea.trim() || p.title.trim()).replace(/\s+/g, ' ');
  const seed = Array.from(topic).reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 1);
  const accent = p.colour;
  const short = topic.replace(/^(?:the|a|an|calculate|how to|use|make|create)\s+/i, '');
  const concise = short.length <= 17 ? short : short.split(' ').slice(-2).join(' ');
  const highlights = p.words.map(
    (line) =>
      line.match(
        /=[^\s]+|\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b|[£$]?\d+(?:[.:]\d+)?%?(?:\s+hours?)?/iu,
      )?.[0] || '',
  );
  const focus =
    highlights[i] && highlights[i].length <= 20
      ? highlights[i]
      : concise.length <= 17
        ? concise
        : 'Scene 0' + (i + 1);
  const names = [
    ['QUESTION', 'METHOD', 'CHECK'],
    ['REVEAL', 'DETAIL', 'TRY IT'],
    ['NEWS', 'DETAILS', 'NEXT'],
  ][mode];
  const top = h * 0.116;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = light;
  g.font = 'bold 24px Arial';
  g.fillText(names[i], w * 0.095, top);
  for (let k = 0; k < 3; k++) {
    const a = w * 0.087,
      x = w * 0.59 + k * a * 1.16;
    rect(x, top - 4, a, 8, 4, '#ffffff42');
    if (k <= i) rect(x, top - 4, a * (k < i ? 1 : u), 8, 4, light);
  }
  g.save();
  g.translate(w * (wide ? 0.265 : 0.49), h * (wide ? 0.5 : 0.362) + (1 - entry) * 22);
  const scale = wide ? 0.94 : h > w ? 1 : 0.69;
  g.scale(scale, scale);
  const history = /\b(derwent|history|heritage|hidden britain|historic)\b/i.test(topic);
  const coffee = /\b(caf[eé]s?|coffee|espresso|latte)(?!\w)/i.test(topic);
  const motoring = /\b(car|cars|motoring|vehicle|vehicles|automotive)\b/i.test(topic);
  if (mode === 0 && history) {
    // Cut-paper landscape. This illustration is schematic.
    circle(80 + 10*t, -68, 77, '#ffcc81');
    for (let j = 0; j < 3; j++) {
      g.fillStyle = ['#bc7855','#68574e','#234954'][j];
      g.beginPath(); g.moveTo(-225,135);
      for (let x=-225;x<=225;x+=5) g.lineTo(x, j*38-34 + 32*Math.sin(x/65+j+t*.6));
      g.lineTo(225,135); g.fill();
    }
    if (i===1) {
      for (let j=0;j<5;j++) {
        const x=-185+j*79+16*u, y=1+Math.cos(j)*17;
        rect(x,y,60,50,1,'#eac292');
        g.fillStyle='#803e34'; g.beginPath();g.moveTo(x-6,y);g.lineTo(x+30,y-33);g.lineTo(x+66,y);g.fill();
        rect(x+20,y+16,14,34,1,ink);
      }
    }
    const water = 99 - 53*Math.sin(t*Math.PI/3);
    rect(-225,water,450,150-water,4,'#1b7783');
    for (let j=0;j<18;j++) rect((j*67+44*t)%405-218,water+4+(j*17)%(144-water),23,2,1,'#93cbd3');
    if(i!==1){
    g.strokeStyle = '#ffcf87'; g.lineWidth = 18;
    for (const x of [-84,84]) {
      g.beginPath();g.arc(x,83,83,Math.PI,2*Math.PI);g.stroke();
    }
    rect(-189,-17,378,20,3,light);
    for (const x of [-166,0,166]) rect(x-12,63,24,43,3,'#ffcf87');
    }
  } else if (mode === 0 && motoring) {
    for (let j=0;j<6;j++) rect((j*90-130*t+540)%540-270,100,53,5,2,'#ffffff77');
    if (i===1) {
      circle(0,16,137,light);circle(0,16,124,ink);
      for(let j=0;j<15;j++){
        const a=Math.PI*(.8+j*.1);
        circle(106*Math.cos(a),16+106*Math.sin(a),4,j>11?gold:accent);
      }
      const a=Math.PI*(.9+u);
      g.strokeStyle=gold;g.lineWidth=8;g.beginPath();g.moveTo(0,16);g.lineTo(92*Math.cos(a),16+92*Math.sin(a));g.stroke();
      circle(0,16,13,gold);label('CHECK',0,83,22,light);
    } else {
    g.translate(15*Math.sin(t*3),0);
    rect(-194,-27,389,91,29,accent);
    rect(-137,-90,205,100,38,accent);
    rect(-119,-77,77,50,12,ink);rect(-26,-77,77,50,12,ink);
    rect(151,-10,39,14,5,light);
    for (const x of [-114,112]) {
      circle(x,56,43,ink);circle(x,56,27,light);circle(x,56,18,ink);
      circle(x+12*Math.sin(12*t),56+12*Math.cos(12*t),5,accent);
    }
    }
  } else if (mode === 0 && coffee) {
    if(i===1){
      rect(-110,-4,220,136,38,light);rect(-81,-156,162,51,12,gold);
      rect(-17,-110,34,16,5,light);rect(-5,-94,10,108,4,'#d78e50');
      for(let j=0;j<6;j++)circle(0,-80+((u*200+j*15)%96),8,'#a65429');
      label('COFFEE',0,64,28,ink);
    }else{
    circle(0,0,147,'#c89568');circle(0,0,139,'#fff2d5');
    rect(103,-20,63,42,15,light);circle(0,0,115,light);circle(0,0,103,'#774125');
    circle(0,0,94,'#c8793e');
    g.rotate(Math.sin(t*2)*.17);
    for(let j=0;j<6;j++) for(const sign of [-1,1]){
      const r=(6-j)*5.1*(.88+.12*Math.cos(t*5));
      circle(sign*r,46-19*j,r,light);
    }
    rect(-4,-75,8,150,4,light);
    }
  } else if (mode === 0) {
    for (let k = -5; k <= 5; k++)
      for (let j = -3; j <= 3; j++) circle(k * 52, j * 52, 2, '#ffffff45');
    g.rotate(-0.045 + 0.02 * t);
    rect(-219, -132, 446, 282, 23, '#07101b75');
    rect(-224, -146, 448, 282, 23, light);
    rect(-201, -122, 402, 57, 12, ink);
    label(focus, 0, -92, 31, light, 367);
    for (let k = 0; k < 3; k++) {
      const y = -43 + k * 56;
      rect(-197, y, 394, 44, 9, k === i ? '#d2efe7' : '#e1e8f0');
      rect(-196, y, 8, 44, 4, k === i ? '#08755b' : '#adbacc');
      label('0' + (k + 1), -156, y + 23, 24, ink);
      if (k <= i && highlights[k] && highlights[k].length <= 17)
        label(highlights[k], -8, y + 23, 24, ink, 202);
      else
        rect(
          -111,
          y + 17,
          (144 + ((seed + 41 * k) % 87)) * (k === i ? 0.48 + 0.52 * entry : 1),
          10,
          5,
          k === i ? '#146751' : '#9dafc4',
        );
    }
    const x = 145 + Math.sin(t * 3) * 8,
      y = -22 + i * 56 - (1 - entry) * 56;
    circle(x, y, 29 + 5 * Math.sin(u * 3), accent);
    circle(x, y, 23, ink);
    label(i === 2 ? '✓' : '→', x, y, 27, light);
  } else if (mode === 1) {
    const glow = g.createRadialGradient(0, 0, 10, 0, 0, 305);
    glow.addColorStop(0, '#dd91ff88');
    glow.addColorStop(1, '#db8eff00');
    g.fillStyle = glow;
    g.fillRect(-310, -310, 620, 620);
    for (let j = 2; j >= 0; j--) {
      g.save();
      g.translate((j - 1) * 52, Math.sin(t * 3 + j) * 9 + j * 19 - 16);
      g.rotate((j - 1) * 0.2 + Math.sin(t * 2) * 0.075);
      rect(-147, -130, 294, 256, 28, ['#fcf4ff', accent, '#a472fc'][j]);
      if (!j) {
        rect(-130, -113, 260, 222, 20, '#20182c');
        if (/\b(light|torch|lamp)\b/i.test(topic)) {
          g.save();
          g.translate(-40, -32);
          g.rotate(-0.58 + Math.sin(t * 2) * 0.14);
          const beam = g.createLinearGradient(29, 0, 139, 0);
          beam.addColorStop(0, '#fffbb9');
          beam.addColorStop(1, '#ffee6600');
          g.fillStyle = beam;
          g.beginPath();
          g.moveTo(29, -20);
          g.lineTo(132, -47);
          g.lineTo(132, 48);
          g.lineTo(29, 20);
          g.fill();
          rect(-57, -15, 82, 30, 10, light);
          rect(4, -23, 28, 46, 6, gold);
          rect(-32, -7, 21, 12, 5, ink);
          g.restore();
        } else {
          g.strokeStyle = accent;
          g.lineWidth = 5;
          for (let k = 0; k < 4; k++) {
            g.beginPath();
            g.ellipse(0, -25, 88 - k * 12, 35, t * 0.9 + k * 0.45 + seed / 90, 0, Math.PI * 2);
            g.stroke();
          }
          circle(0, -25, 20, gold);
        }
        label(focus, 0, 74, 29, light, 230);
      }
      g.restore();
    }
    g.save();
    g.translate(124, 68);
    g.rotate(-0.1);
    rect(-63, -35, 126, 70, 35, gold);
    label('0' + (i + 1), 0, 0, 34, ink);
    g.restore();
  } else {
    for (let j = 0; j < 30; j++)
      circle(
        ((seed + j * 97) % 500) - 250,
        ((seed + j * 53) % 236) - 183,
        1.2 + (j % 3),
        '#ffffffe0',
      );
    circle(0, 10 - t * 19, 116, paper);
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(-270, 155);
      for (let x = -270; x <= 270; x += 6)
        g.lineTo(x, 54 + k * 39 + Math.sin(x / 83 + t * (k + 1) * 0.5 + seed) * 31);
      g.lineTo(270, 155);
      g.closePath();
      g.fillStyle = ['#ed8454', '#aa3855', '#351832'][k];
      g.fill();
    }
    g.save();
    g.rotate(-0.07);
    rect(-166, 70, 332, 69, 7, paper);
    label(focus, 0, 105, 34, ink, 297);
    g.restore();
  }
  g.restore();
  const max = wide ? w * 0.39 : w * (h > w ? 0.7 : 0.796);
  const size = wide ? 55 : h > w ? 60 : 41;
  const text = p.words[i].trim().replace(/\s+/g, ' ');
  let lines: string[] = [],
    font = size;
  for (; font >= 24; font -= 2) {
    g.font = mode === 2 ? 'bold ' + font + 'px Georgia' : 'bold ' + font + 'px Arial';
    lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      if (line && g.measureText(line + ' ' + word).width > max) {
        lines.push(line);
        line = '';
      }
      for (const c of Array.from((line ? ' ' : '') + word)) {
        if (g.measureText(line + c).width > max) {
          lines.push(line);
          line = '';
        }
        line += c;
      }
    }
    if (line) lines.push(line);
    if (lines.length * font * 1.12 <= h * (wide ? 0.51 : h > w ? 0.213 : 0.283)) break;
  }
  const x = w * (wide ? 0.52 : 0.096),
    y = h * (wide ? 0.5 : h > w ? 0.66 : 0.706) - (lines.length - 1) * font * 0.56;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = mode === 2 ? paper : light;
  lines.forEach((line, j) =>
    g.fillText(line, x + (1 - entry) * (11 + j * 3), y + j * font * 1.12, max),
  );
  g.restore();
  return true;
}
