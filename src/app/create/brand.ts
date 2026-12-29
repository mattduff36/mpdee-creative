import type { Project } from './local';

export const branded = (p: Project) => p.style === 'Brand' || p.style === 'Brand photos';
export function ink(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000000' : '#ffffff';
}
export function brandFrame(
  g: CanvasRenderingContext2D,
  p: Project,
  w: number,
  h: number,
  i: number,
  u: number,
  v?: HTMLVideoElement,
  img?: ImageBitmap,
) {
  const primary = p.colour,
    secondary = p.secondary || '#ffce70';
  const bg = i === 2 ? secondary : primary,
    accent = i === 2 ? primary : secondary,
    fg = ink(bg);
  const wide = w > h,
    small = Math.min(w, h),
    cx = w * (wide ? 0.257 : 0.465);
  const span = w * (wide ? 0.375 : 0.76),
    cy = h * (wide ? 0.53 : 0.71);
  const ease = (x: number) => 1 - (1 - Math.min(1, x)) ** 3;
  const enter = ease(u * 4);
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  function words(str: string, y: number, height: number, start: number) {
    const content = str.trim().replace(/\s+/g, ' ');
    if (!content) return;
    for (let px = Math.floor(start); px >= 10; px--) {
      g.font = 'bold ' + px + 'px Arial,sans-serif';
      const lines: string[] = [];
      let line = '';
      for (const word of content.split(' ')) {
        const next = line ? line + ' ' + word : word;
        if (g.measureText(next).width <= span) {
          line = next;
          continue;
        }
        if (line) lines.push(line);
        line = '';
        for (const char of word) {
          if (line && g.measureText(line + char).width > span) {
            lines.push(line);
            line = '';
          }
          line += char;
        }
      }
      if (line) lines.push(line);
      if (lines.length * px * 1.13 > height) continue;
      g.fillStyle = fg;
      lines.forEach((t, n) => g.fillText(t, cx, y + (n - (lines.length - 1) / 2) * px * 1.13));
      return;
    }
  }
  words(p.title, h * (wide ? 0.24 : 0.16), h * (wide ? 0.2 : 0.13), small * 0.063);
  words(
    p.words[i],
    cy + 6 * (1 - enter),
    h * (wide ? 0.32 : 0.215),
    small * (i === 2 ? 0.079 : 0.071),
  );
  const y = h * (wide ? 0.49 : 0.416),
    x = w * (wide ? 0.676 : 0.465);
  const side = Math.min(wide ? w * 0.39 : w * 0.76, h * (wide ? 0.68 : 0.344));
  const scale = side * 0.925 * (0.94 + 0.04 * enter + 0.02 * u);
  g.save();
  g.translate(x, y);
  function panel(n: number, dx: number, dy: number, size: number, angle: number) {
    g.save();
    g.translate(dx * scale, dy * scale);
    g.rotate(angle);
    const a = size * scale;
    g.beginPath();
    g.roundRect(-a * 0.51, -a * 0.51, a * 1.02, a * 1.02, a * 0.09);
    g.fillStyle = fg;
    g.fill();
    g.beginPath();
    g.roundRect(-a * 0.49, -a * 0.49, a * 0.98, a * 0.98, a * 0.078);
    g.clip();
    g.fillStyle = accent;
    g.fillRect(-a / 2, -a / 2, a, a);
    if (img) {
      const strip = p.style === 'Brand photos';
      const frameH = strip ? img.height / 3 : img.height;
      const cut = Math.min(img.width, frameH);
      g.drawImage(
        img,
        (img.width - cut) / 2,
        (frameH - cut) / 2 + (strip ? n * frameH : 0),
        cut,
        cut,
        -a / 2,
        -a / 2,
        a,
        a,
      );
    } else {
      g.fillStyle = ink(accent);
      const context=[p.title,...p.words].join(' ');
      const craft=/\b(pottery|ceramics?|clay|potters?)\b/i.test(context);
      const bake=/\b(bread|baking|baker[y]?|sourdough|loaf)\b/i.test(context);
      const classEvent=/\b(class|workshop|lesson|course|session|tour)\b/i.test(context);
      const dateMark=classEvent && n===2;
      if (dateMark || craft || bake) {
        g.save();
        g.scale(a/100,a/100);
        g.strokeStyle=ink(accent);g.lineWidth=2.6;g.lineCap='round';g.lineJoin='round';
        const path=(points:number[][])=>{
          g.beginPath();
          points.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));
          g.stroke();
        };
        if(dateMark){
          g.beginPath();g.roundRect(-24,-20,48,42,5);g.stroke();
          path([[-24,-9],[24,-9]]);path([[-13,-25],[-13,-15]]);path([[13,-25],[13,-15]]);
          path([[-10,6],[-3,13],[11,0]]);
        }else if(craft){
          if(n===0){
            g.beginPath();g.ellipse(0,-17,17,4,0,0,Math.PI*2);g.stroke();
            for(const sign of [-1,1]){
              g.beginPath();g.moveTo(sign*17,-17);g.bezierCurveTo(sign*9,-5,sign*31,3,sign*12,20);g.stroke();
            }
            path([[-12,20],[12,20]]);path([[-19,3],[-10,8],[0,3],[10,8],[19,3]]);
          }else{
            g.beginPath();g.ellipse(-3,15,22,5,0,0,Math.PI*2);g.stroke();
            g.beginPath();g.moveTo(-23,14);g.bezierCurveTo(-22,-9,9,-14,17,14);g.stroke();
            path([[6,-9],[17,-26],[23,-22],[12,-6],[4,-3],[6,-9]]);
          }
        }else{
          g.beginPath();g.ellipse(0,0,27,17,-0.4,0,Math.PI*2);g.stroke();
          for(const j of [-10,0,10])path([[j-3,-6-j*.32],[j+3,5-j*.32]]);
        }
        g.restore();
      } else {
      // Set the supplied scene words as a compact title card when no image is available.
      const tokens=p.words[n].trim().split(/\s+/);
      let px=a*0.155;
      let rows:string[]=[];
      for (;px>=a*0.05;px-=a*0.005) {
        g.font='bold '+px+'px Arial,sans-serif';
        rows=[];
        for(const word of tokens) {
          const last=rows.length-1;
          if(last>=0 && g.measureText(rows[last]+' '+word).width<=a*0.67) rows[last]+=' '+word;
          else rows.push(word);
        }
        if(rows.length*px*1.12<=a*0.52) break;
      }
      if(rows.length*px*1.12>a*0.52) rows=[p.title];
      rows.forEach((row,j)=>g.fillText(row,0,(j-(rows.length-1)/2)*px*1.12,a*0.67));
      }
      g.beginPath();
      g.arc(0, 0, a * 0.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u);
      g.strokeStyle = ink(accent);
      g.lineWidth = a * 0.023;
      g.stroke();
    }
    g.restore();
  }
  if (v && v.videoWidth) {
    const dw = Math.min(
      w * (wide ? 0.404 : 0.766),
      (h * (wide ? 0.67 : 0.355) * v.videoWidth) / v.videoHeight,
    );
    const dh = (dw * v.videoHeight) / v.videoWidth;
    const maxH = h * (wide ? 0.67 : 0.355),
      maxW = w * (wide ? 0.404 : 0.766);
    if (p.fit === 'Fit') g.drawImage(v, -dw / 2, -dh / 2, dw, dh);
    else {
      const f = Math.max(maxW / v.videoWidth, maxH / v.videoHeight);
      g.drawImage(
        v,
        (v.videoWidth - maxW / f) / 2,
        (v.videoHeight - maxH / f) / 2,
        maxW / f,
        maxH / f,
        -maxW / 2,
        -maxH / 2,
        maxW,
        maxH,
      );
    }
  } else if (i === 0) {
    g.fillStyle = accent;
    g.beginPath();
    g.arc(0, 0, scale * 0.5, 0, Math.PI * 2);
    g.fill();
    panel(0, 0, 0, 0.84, (u - 0.5) * 0.13);
  } else if (i === 1) {
    const spread = Math.min(1.5, (wide ? w * 0.39 : w * 0.742) / side);
    panel(0, -0.224 * spread, -0.11, 0.52, -0.15);
    panel(1, 0.156 * spread, 0.025, 0.776, 0.08 + (1 - enter) * 0.2 - u * 0.08);
  } else {
    const spread = Math.min(0.52, ((wide ? w * 0.402 : w * 0.749) / side) * 0.5);
    panel(0, -spread * 0.56, -0.08, 0.37, -0.22);
    panel(1, spread * 0.56, -0.08, 0.37, 0.22);
    panel(2, 0, 0.025, 0.79, 0.07 * (1 - enter));
  }
  if (p.kind === 'Tutorial' && (img || v)) {
    const a = side * 0.13;
    g.beginPath();
    g.arc(-side * 0.33, -side * 0.29, a, 0, Math.PI * 2);
    g.fillStyle = fg;
    g.fill();
    g.fillStyle = bg;
    g.font = 'bold ' + a * 1.16 + 'px Arial,sans-serif';
    g.fillText(String(i + 1), -side * 0.33, -side * 0.29);
  }
  g.restore();
  for (let j = 0; j < 3; j++) {
    const left = cx - span / 2 + (j * span) / 3;
    g.globalAlpha = 0.29;
    g.fillStyle = fg;
    g.fillRect(left, h * 0.843, span / 3 - 8, 6);
    if (j <= i) {
      g.globalAlpha = 1;
      g.fillRect(left, h * 0.843, (span / 3 - 8) * (j === i ? u : 1), 6);
    }
  }
  g.restore();
}
