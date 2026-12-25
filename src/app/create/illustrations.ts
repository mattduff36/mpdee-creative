import type { Project } from './local';
import { topics } from './topics';

const ease = (v: number) => {
  const a = Math.max(0, Math.min(1, v));
  return a * a * (3 - 2 * a);
};
const tau = Math.PI * 2;
// Artwork coordinates are 600 by 300. Keep all graphics separate from caption bounds.
export function illustrate(
  g: CanvasRenderingContext2D,
  p: Project,
  w: number,
  h: number,
  i: number,
  u: number,
) {
  const k = topics.findIndex((o) => o.style === p.style);
  if (k < 0) return false;
  const wide = w > h,
    s = Math.min(w, h),
    phase = i + u,
    accent = p.colour,
    white = '#fff9ed',
    ink = '#122134';
  const bg = ['#173f3b', '#fff3d9', '#142b49', '#221d3c', '#122345'][k],
    text = k === 1 ? ink : white;
  function rect(
    x: number,
    y: number,
    a: number,
    b: number,
    c: string | CanvasGradient,
    r: number | number[] = 0,
  ) {
    g.beginPath();
    g.roundRect(x, y, a, b, r);
    g.fillStyle = c;
    g.fill();
  }
  function dot(x: number, y: number, r: number, c: string) {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fillStyle = c;
    g.fill();
  }
  function line(x: number, y: number, a: number, b: number, c: string, l = 5) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.lineWidth = l;
    g.strokeStyle = c;
    g.stroke();
  }
  function label(t: string, x: number, y: number, size: number, c: string) {
    g.font = 'bold ' + size + 'px Arial, sans-serif';
    g.fillStyle = c;
    g.fillText(t, x, y);
  }
  function copy(value: string, cx: number, cy: number, width: number, height: number, px: number) {
    const str = value.trim().replace(/\s+/g, ' ');
    if (!str) return;
    let lines: string[] = [];
    for (; px >= 12; px--) {
      g.font = 'bold ' + px + 'px Arial, sans-serif';
      lines = [];
      let row = '';
      for (const word of str.split(' ')) {
        const candidate = row ? row + ' ' + word : word;
        if (g.measureText(candidate).width <= width) {
          row = candidate;
          continue;
        }
        if (row) lines.push(row);
        row = '';
        for (const ch of Array.from(word)) {
          if (row && g.measureText(row + ch).width > width) {
            lines.push(row);
            row = '';
          }
          row += ch;
        }
      }
      if (row) lines.push(row);
      if (lines.length * px * 1.12 <= height && lines.every((t) => g.measureText(t).width <= width))
        break;
    }
    g.fillStyle = text;
    lines.forEach((t, j) =>
      g.fillText(t, cx, cy + (j - (lines.length - 1) / 2) * px * 1.12, width),
    );
  }
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineCap = 'round';
  rect(0, 0, w, h, bg);
  const cx = wide ? w * 0.26 : w * 0.466,
    span = w * (wide ? 0.355 : 0.748);
  const capY = h * (wide ? 0.5 : 0.712);
  copy(p.title, cx, h * (wide ? 0.24 : 0.166), span, h * 0.112, Math.round(s * 0.055));
  copy(
    p.words[i],
    cx,
    capY + 7 * (1 - ease(u * 5)),
    span,
    h * (wide ? 0.3 : 0.19),
    Math.round(s * 0.067),
  );
  const left = cx - span / 2,
    bar = span / 3;
  for (let j = 0; j < 3; j++) {
    rect(left + j * bar, h * 0.837, bar - 9, 7, k === 1 ? '#cdbf9e' : '#53687c', 3);
    if (i >= j)
      rect(
        left + j * bar,
        h * 0.837,
        (bar - 9) * (i === j ? u : 1),
        7,
        k === 1 ? '#126044' : accent,
        3,
      );
  }
  g.save();
  const scale = Math.min((w * (wide ? 0.402 : 0.76)) / 600, (h * 0.394) / 300);
  g.translate(w * (wide ? 0.674 : 0.466), h * (wide ? 0.49 : 0.426));
  const camera = scale * (0.952 + (0.046 * phase) / 3);
  g.scale(camera, camera);
  g.translate(-300, -150);
  if (k === 0) {
    // A sweeping squeegee clears a busy shop window, leaving one legible notice.
    const x = 50 + 500 * ease((phase - 0.97) * 1.17);
    rect(36, 14, 528, 272, '#edbb8c', 12);
    rect(53, 49, 494, 219, '#103437');
    rect(70, 67, 460, 185, '#285359');
    rect(202, 105, 196, 112, white, 10);
    label('9 – 5', 300, 163, 65, ink);
    g.save();
    g.beginPath();
    g.rect(x, 64, 550 - x, 190);
    g.clip();
    for (let j = 0; j < 6; j++) {
      g.save();
      g.translate(136 + 165 * (j % 3), 116 + 90 * Math.floor(j / 3));
      g.rotate((j % 2 ? 1 : -1) * (0.14 + 0.045 * Math.sin(phase * 5 + j)));
      rect(-66, -36, 132, 72, [accent, '#ff8369', '#8acfc6'][j % 3], 4);
      for (let n = 0; n < 3; n++)
        line(-43, n * 15 - 15, 40 - (n === 2 ? 35 : 0), n * 15 - 15, ink, 7);
      g.restore();
    }
    g.restore();
    if (i === 1) {
      line(x, 74, x, 240, white, 16);
      line(x, 160, x + 36, 160, accent, 14);
    }
    for (let n = 0; n < 12; n++)
      rect(24 + 46 * n, 12, 46, 58, n % 2 ? white : '#ed734f', [0, 0, 22, 22]);
    if (i === 2) {
      g.strokeStyle = accent;
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(300, 161, 130, 83, 0, -1.57, -1.57 + tau * ease(u * 2));
      g.stroke();
    }
  } else if (k === 1) {
    // A real spoon measure fans into a one-to-three recipe and a top-down bowl.
    const mix = ease((phase - 1.82) * 3),
      green = '#377449';
    if (mix > 0) {
      dot(300, 150, 139, '#c28950');
      dot(300, 145, 134, white);
      dot(300, 145, 110, accent);
      for (let a = 0; a < 16; a++) {
        const angle = a * 2.4 + u * 5,
          rad = 26 + a * 4;
        dot(300 + Math.cos(angle) * rad, 145 + Math.sin(angle) * rad, 5, green);
      }
      g.save();
      g.translate(300 + Math.sin(u * tau * 2) * 44, 145 + Math.cos(u * tau * 2) * 27);
      g.rotate(-0.44 + u * 0.7);
      for (const r of [18, 34, 47]) {
        g.beginPath();
        g.ellipse(0, 0, r, 66, 0, 0, tau);
        g.strokeStyle = ink;
        g.lineWidth = 4;
        g.stroke();
      }
      line(0, 67, 0, 121, ink, 18);
      g.restore();
    }
    g.save();
    g.globalAlpha = 1 - mix;
    for (let n = 0; n < 4; n++) {
      const spread = ease((phase - 0.64) * 2),
        x = 300 + (n - 1.5) * 134 * spread;
      if (n && !spread) continue;
      g.save();
      g.translate(x, 142 + Math.cos(phase * 5 + n) * 7);
      g.rotate((n - 1.5) * 0.14 * (1 - spread));
      line(0, -10, 0, 119, ink, 20);
      g.beginPath();
      g.ellipse(0, -45, 51, 69, 0, 0, tau);
      g.fillStyle = ink;
      g.fill();
      g.beginPath();
      g.ellipse(0, -45, 42, 58, 0, 0, tau);
      g.fillStyle = n === 0 ? accent : phase > 1 + n * 0.18 ? green : white;
      g.fill();
      dot(-12, -67, 9, white);
      g.restore();
    }
    g.restore();
  } else if (k === 2) {
    // The ferry leaves, then a trail draws along a curved coastline.
    const sunset = ease((phase - 1.85) * 1.2);
    g.save();
    g.beginPath();
    g.roundRect(12, 6, 576, 288, 24);
    g.clip();
    const sky = g.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#69b6cd');
    sky.addColorStop(1, accent);
    rect(10, 0, 580, 300, sky);
    dot(449, 69 + sunset * 78, 54, '#ffdb89');
    rect(0, 134, 600, 166, '#25678a');
    for (let j = 0; j < 10; j++)
      line(
        354 + j * 8 + 16 * Math.sin(phase * 6 + j),
        147 + j * 11,
        508 - j * 8,
        147 + j * 11,
        '#ffc884',
        4,
      );
    g.fillStyle = '#326356';
    g.beginPath();
    g.moveTo(0, 106);
    g.bezierCurveTo(350, 90, 63, 270, 610, 255);
    g.lineTo(610, 310);
    g.lineTo(0, 310);
    g.fill();
    const boat = 230 + ease(phase) * 450;
    rect(boat, 105, 100, 28, white, 12);
    rect(boat + 23, 80, 53, 32, accent, 5);
    dot(boat + 49, 96, 7, ink);
    const point = (t: number) => [54 + 426 * t, 146 + 118 * ease(t * 1.25)];
    for (let j = 0; j <= 24; j++) {
      const [x, y] = point(j / 24);
      dot(x, y, 5, j / 24 < phase - 1 ? accent : white);
    }
    const [x, y] = point(ease(phase - 1));
    line(x, y - 30, x, y, white, 6);
    dot(x, y - 34, 17, accent);
    dot(x, y - 34, 7, ink);
    g.restore();
  } else if (k === 3) {
    const aim = ease((phase - 0.92) * 1.36),
      a = -0.54 + aim * 1.07;
    rect(17, 254, 566, 22, '#9a7898', 10);
    rect(272, 213, 250, 41, '#7e758a', 9);
    g.save();
    g.translate(251, 89);
    g.rotate(-a);
    g.beginPath();
    g.moveTo(-48, 0);
    g.lineTo(48, 0);
    g.lineTo(115, 240);
    g.lineTo(-115, 240);
    g.closePath();
    const light = g.createLinearGradient(0, 0, 0, 240);
    light.addColorStop(0, '#fff4ab');
    light.addColorStop(1, '#ffcd6200');
    g.fillStyle = light;
    g.fill();
    g.restore();
    line(104, 236, 66, 104, '#a390e3', 19);
    line(66, 104, 218, 46, '#d2c2ff', 19);
    line(218, 46, 251, 89, '#d2c2ff', 17);
    rect(30, 228, 150, 26, accent, 12);
    dot(66, 104, 21, accent);
    g.save();
    g.translate(251, 89);
    g.rotate(-a);
    dot(0, 13, 27, white);
    rect(-64, -52, 128, 69, accent, 28);
    rect(-72, 3, 144, 16, accent, 7);
    g.restore();
    g.save();
    g.globalAlpha = 0.45 + 0.54 * aim;
    rect(272, 211, 250, 26, white, 5);
    g.restore();
    line(395, 213, 395, 239, ink, 4);
    dot(210 + aim * 160 + 6 * Math.sin(phase * 5), 196, 7, white);
  } else {
    // Compare equal widths, introduce the quarter boundaries, then align the two fills.
    for (let n = 0; n < 2; n++) {
      const y = 41 + n * 132,
        shift = n ? (1 - ease(phase - 0.84)) * 29 : 0;
      label(n ? '2/4' : '1/2', 69, y + 44, 46, white);
      rect(131 + shift, y, 400, 88, '#435b84', 10);
      rect(131 + shift, y, 200, 88, accent, 10);
      for (let j = 1; j < 4; j++) {
        const f = n || j === 2 ? 1 : ease((phase - 1) * 2);
        if (f) rect(128 + shift + 100 * j, y, 6, 88 * f, ink);
      }
    }
    if (i === 2) line(331, 24, 331, 24 + 252 * ease(u * 2), '#ffad74', 6);
  }
  g.restore();
  g.restore();
  return true;
}
