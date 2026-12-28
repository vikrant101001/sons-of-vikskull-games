/* Escape from Notjub: the nine portraits, painted in code. One lamp from the left, everything else lost in the dark. */
const N = 9, CW = 240, CH = 300;
let sd = 5; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, J = a => (R() - .5) * 2 * a;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), col = (h, k = 1, a = 1) => { const [r, g, b] = rgb(h); return `rgba(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0},${a})`; };
// jaw, cheek: face shape. brow: tilt. lid: how closed the eyes are. age: lines
const F = [
  { skin: '#a06c4a', cloth: '#7d6231', jaw: 25, chin: 192, cheek: 37, brow: 2, lid: .3, lips: '#6d3630' },
  { skin: '#6e4833', cloth: '#26323f', jaw: 36, chin: 196, cheek: 43, brow: -3, lid: .45, lips: '#4d2c26', age: .5 },
  { skin: '#d8b196', cloth: '#7e868d', jaw: 23, chin: 188, cheek: 38, brow: 4, lid: .2, lips: '#97524c' },
  { skin: '#b5805d', cloth: '#a0978a', jaw: 33, chin: 196, cheek: 41, brow: -2, lid: .4, lips: '#7b4439', stubble: .5, age: .4 },
  { skin: '#d6ae95', cloth: '#33283a', jaw: 25, chin: 197, cheek: 36, brow: -4, lid: .5, lips: '#83403d', age: 1 },
  { skin: '#a87552', cloth: '#6a3f26', jaw: 32, chin: 196, cheek: 40, brow: -1, lid: .35, lips: '#6b3b30', age: .3 },
  { skin: '#8a5a40', cloth: '#234544', jaw: 26, chin: 190, cheek: 38, brow: -4, lid: .3, lips: '#5f302a' },
  { skin: '#dbb398', cloth: '#4a5c6e', jaw: 25, chin: 202, cheek: 34, brow: 5, lid: .4, lips: '#96605a', stubble: .25, age: .3 },
  { skin: '#5e3d2c', cloth: '#45553a', jaw: 29, chin: 191, cheek: 41, brow: 1, lid: .4, lips: '#492622', age: .7 }
];
export function paintFaces() {
  return F.map((f, i) => {
    sd = 91 + i * 77; const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round';
    const path = d => new Path2D(d), fill = (d, s) => { g.fillStyle = s; g.fill(typeof d === 'string' ? path(d) : d); }, line = (d, s, w) => { g.strokeStyle = s; g.lineWidth = w; g.stroke(path(d)); };
    const soft = (x, y, rx, ry, s, a = 1, rot = 0) => { g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, s); q.addColorStop(1, s.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    const lit = (h, k0, k1, x0 = 70, x1 = 170) => { const q = g.createLinearGradient(x0, 90, x1, 130); q.addColorStop(0, col(h, k0)); q.addColorStop(.42, col(h, k0 * .72)); q.addColorStop(1, col(h, k1)); return q; };
    const dabs = (n, x, y, w, h, s, a, ang = -1, len = 26) => { for (let k = 0; k < n; k++) { g.save(); g.globalAlpha = a * R(); g.translate(x + J(w), y + J(h)); g.rotate(ang + J(.35)); g.fillStyle = s; g.beginPath(); g.ellipse(0, 0, len * (.4 + R()), 1.5 + R() * 3.5, 0, 0, 7); g.fill(); g.restore(); } };
    g.fillStyle = '#0a0c0d'; g.fillRect(0, 0, CW, CH); soft(64, 96, 150, 170, 'rgba(66,76,80,1)', .55); dabs(60, 120, 120, 130, 130, '#2a3134', .3, -.7, 40);
    const X = 118, jl = X - f.jaw, jr = X + f.jaw, cl = X - f.cheek, cr = X + f.cheek, ch = f.chin;
    const face = `M${cl} 116 C${cl - 1} 84 ${X - 28} 68 ${X} 68 C${X + 28} 68 ${cr + 1} 84 ${cr} 116 C${cr} 142 ${jr + 5} 162 ${jr - 2} 175 C${X + 16} ${ch - 1} ${X + 9} ${ch} ${X} ${ch} C${X - 9} ${ch} ${X - 16} ${ch - 1} ${jl + 2} 175 C${jl - 5} 162 ${cl} 142 ${cl} 116Z`;
    const hair = (d, h, n = 40, ang = 1.4) => { fill(d, lit(h, 1.5, .35)); g.save(); g.clip(path(d)); dabs(n, X - 14, 110, 60, 80, col(h, 2.6), .5, ang, 24); dabs(n, X + 30, 120, 50, 80, '#000', .5, ang, 24); g.restore(); };
    const cloth = (d, h, n = 34, ang = 1.2) => { fill(d, lit(h, 1.05, .22, 30, 200)); g.save(); g.clip(path(d)); dabs(n, 80, 250, 80, 50, col(h, 1.6), .3, ang, 34); dabs(n, 150, 250, 80, 60, '#000', .45, -ang, 40); g.restore(); };
    /* behind the head */
    if (i === 0) hair('M70 128 C58 66 96 44 120 46 C150 46 178 70 168 128 C172 170 166 190 158 206 L84 206 C70 186 72 160 70 128Z', '#1d1512');
    if (i === 2) cloth('M58 214 C44 132 62 48 122 38 C182 46 194 132 182 214Z', '#8b9299', 50, 1.5);
    if (i === 4) hair('M96 58 C92 30 142 28 142 56Z', '#5f5c57', 14, .2);
    if (i === 6) hair('M74 136 C60 60 100 46 122 48 C156 48 174 78 166 140 C166 160 160 164 152 164 L84 164 C76 160 76 150 74 136Z', '#1a1210');
    if (i === 8) cloth('M70 108 C46 40 88 10 128 14 C178 16 184 70 166 108Z', '#8b6d3d', 44, .5);
    /* neck and clothes */
    fill(`M${X - 21} 164 L${X - 25} 232 L${X + 27} 232 L${X + 21} 164Z`, lit(f.skin, .74, .14)); soft(X + 14, 196, 34, 18, 'rgba(6,5,7,1)', .6);
    cloth(`M22 300 C28 262 56 240 ${X - 25} 212 C${X - 14} 236 ${X + 14} 236 ${X + 26} 212 C184 240 212 262 218 300Z`, f.cloth);
    if (i === 0) { cloth('M0 300 C10 240 54 222 84 202 C96 230 140 236 158 202 C190 222 232 246 240 300Z', '#8f713a', 50, .9); line('M84 206 C100 236 138 238 156 206', 'rgba(10,8,5,.6)', 3); hair('M150 150 C168 180 160 230 168 288 L150 292 C146 240 150 190 146 160Z', '#1d1512', 20, 1.3); }
    if (i === 1) { cloth('M10 300 C20 246 56 230 84 192 L104 246 L98 300Z', '#2b3947'); cloth('M230 300 C220 246 184 230 154 192 L136 246 L142 300Z', '#1c252f'); fill('M100 238 L118 262 L138 238 L128 300 L110 300Z', '#0e1216'); }
    if (i === 3) { line('M78 232 L92 300', 'rgba(60,54,46,.9)', 9); line('M160 232 L150 300', 'rgba(25,22,18,.9)', 9); }
    if (i === 4) { cloth('M40 300 C48 244 72 224 88 184 C92 222 108 252 118 300Z', '#40324a'); cloth('M200 300 C192 244 170 224 152 184 C146 222 130 252 118 300Z', '#211926'); fill('M100 226 L118 262 L136 226 L128 210 L108 210Z', col('#a59d90', .45)); }
    if (i === 5) { line('M70 240 L88 300', '#17130f', 10); line('M170 240 L156 300', '#0b0908', 10); }
    if (i === 6) { cloth('M58 236 C54 200 84 188 118 194 C156 188 184 200 180 238 C160 258 76 258 58 236Z', '#8e2d24', 40, .35); cloth('M150 226 C176 236 184 270 180 300 L146 300 C152 272 148 250 150 226Z', '#6d211b', 16, 1.4); line('M66 226 C92 244 142 244 172 222', 'rgba(20,4,3,.7)', 4); }
    if (i === 7) { cloth('M84 214 L104 256 L118 232 L136 256 L156 212 L160 226 L140 268 L118 244 L98 268 L78 228Z', '#8d8778', 14); line('M176 236 L120 300', '#1f1610', 11); }
    /* the face: lit side, then the dark side cut along the nose */
    const P = path(face); g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 14; fill(P, lit(f.skin, .98, .16, 74, 160)); g.restore(); g.save(); g.clip(P);
    dabs(46, 100, 120, 30, 50, col(f.skin, 1.18), .2, .9, 15); dabs(40, 140, 130, 26, 60, col(f.skin, .3), .35, -.9, 16);
    fill(`M${X + 5} 66 C${X + 1} 90 ${X + 8} 104 ${X + 3} 118 L${X + 13} 150 C${X + 9} 158 ${X + 12} 170 ${X + 8} 178 L${X + 6} 206 L200 206 L200 60Z`, 'rgba(8,8,12,.5)'); soft(X + 40, 130, 34, 80, 'rgba(4,4,7,1)', .75);
    soft(X - 27, 150, 13, 20, col(f.skin, .3), .28, .5); soft(X - 24, 133, 17, 9, col(f.skin, 1.35), .3, -.3); soft(X + 8, ch, 22, 8, 'rgba(8,6,6,1)', .4);
    for (const s of [-1, 1]) soft(X + s * 19 + 1, 119, 17, 13, 'rgba(12,8,9,1)', s < 0 ? .82 : .95);
    if (f.stubble) { soft(X - 2, 176, 40, 30, 'rgba(24,18,16,1)', f.stubble); }
    if (i === 5) { hair(`M${cl - 4} 128 C${cl + 6} 150 ${X - 20} 153 ${X - 14} 160 C${X - 6} 154 ${X + 8} 154 ${X + 15} 160 C${X + 24} 152 ${cr - 6} 150 ${cr + 4} 128 L${cr + 6} 220 L${cl - 6} 220Z`, '#1a1411', 60, 1.5); }
    g.restore();
    /* eyes, brows, nose, mouth */
    for (const s of [-1, 1]) {
      const x = X + s * 19 + 1, y = 119, o = 5.4 * (1 - f.lid * .75), k = s < 0 ? 1 : .42; fill(`M${x - 11} ${y + 1} Q${x} ${y - o - 3} ${x + 11} ${y + .5} Q${x} ${y + o} ${x - 11} ${y + 1}Z`, `rgba(${178 * k},${172 * k},${162 * k},.75)`); g.fillStyle = '#070505'; g.beginPath(); g.arc(x - .5, y - .4, 4.7, 0, 7); g.fill(); g.fillStyle = `rgba(235,235,225,${s < 0 ? .85 : .35})`; g.beginPath(); g.arc(x - 2.2, y - 2, 1.1, 0, 7); g.fill();
      line(`M${x - 12} ${y + 1} Q${x} ${y - o - 4.5} ${x + 12} ${y}`, 'rgba(8,5,5,.95)', 2.6); line(`M${x - 9} ${y + 5} Q${x} ${y + 8 + f.lid * 2} ${x + 9} ${y + 4}`, 'rgba(15,8,8,.5)', 1.3); const b = f.brow * -s * s; line(`M${x - s * 12} ${105 + b * .9 + (i === 4 ? 0 : 1)} Q${x} ${101 - b * .2} ${x + s * 13} ${106 - b * .5}`, i === 4 ? 'rgba(120,112,104,.8)' : i === 7 ? 'rgba(84,42,22,.9)' : 'rgba(10,7,6,.92)', i === 1 || i === 5 ? 5 : 3.4);
      if (f.age) { line(`M${x - s * 6} ${y + 11} Q${x + s * 4} ${y + 14} ${x + s * 11} ${y + 9}`, `rgba(20,10,8,${f.age * .45})`, 1.2); line(`M${X + s * 13} 151 Q${X + s * 21} 160 ${X + s * 20} 171`, `rgba(20,10,8,${f.age * .45})`, 1.6); }
    }
    fill(`M${X + 2} 116 L${X - 5} 146 Q${X - 7} 152 ${X} 153 Q${X + 9} 153 ${X + 10} 147 Z`, col(f.skin, .5, .28)); line(`M${X - 3} 118 L${X - 4} 143`, col(f.skin, 1.35, .45), 2.6); line(`M${X - 9} 149 Q${X - 7} 153 ${X - 3} 152`, 'rgba(14,6,6,.8)', 2); line(`M${X + 3} 153 Q${X + 9} 154 ${X + 10} 148`, 'rgba(6,3,4,.9)', 2.4);
    const my = i === 7 ? 172 : 169; if (i !== 5) fill(`M${X - 13} ${my} Q${X - 4} ${my - 5} ${X} ${my - 3} Q${X + 5} ${my - 5} ${X + 13} ${my + .5} Q${X} ${my + 9} ${X - 13} ${my}Z`, col(f.lips, .8, .75)); line(`M${X - 14} ${my + 1} Q${X} ${my - 1} ${X + 14} ${my + 1.5}`, 'rgba(10,4,5,.95)', 2); soft(X - 3, my + 11, 11, 4, 'rgba(10,5,6,1)', .5);
    /* what covers the head */
    if (i === 0) hair('M118 62 C96 62 82 84 78 128 C64 96 74 50 118 48 C164 50 172 96 162 130 C156 88 142 62 118 62Z', '#1d1512', 50, 1.1);
    if (i === 1) { hair('M74 116 C72 98 78 88 84 84 L154 84 C160 90 164 100 162 116 L156 98 L82 98Z', '#0f0c0b', 12); cloth('M62 72 C60 40 92 24 120 24 C150 24 178 40 176 72 L160 90 L80 90Z', '#202a36', 40, .1); fill('M78 86 C92 80 146 80 160 86 C166 96 160 104 154 102 C134 92 104 92 84 102 C78 104 72 96 78 86Z', '#07090b'); line('M82 97 C104 88 134 88 154 97', 'rgba(150,165,175,.35)', 1.6); fill('M110 56 L119 48 L128 56 L125 70 L119 74 L113 70Z', col('#8f8766', .75)); }
    if (i === 2) { hair('M82 128 C78 92 90 74 118 72 C148 74 158 92 154 128 L148 104 L128 98 L122 108 L108 97 L92 106Z', '#120f14', 26, 1.3); cloth('M58 214 C40 130 58 44 122 34 C186 44 200 130 182 214 C168 200 164 170 164 128 C162 84 146 66 118 66 C92 66 76 84 76 128 C76 170 72 200 58 214Z', '#8b9299', 60, 1.5); }
    if (i === 3) { hair('M78 126 C74 108 78 96 82 90 L90 92 L84 108Z', '#15100e', 8); cloth('M74 98 C70 56 96 44 120 44 C148 44 168 60 162 98 C140 82 100 82 74 98Z', '#74271f', 36, .3); line('M76 96 C102 80 138 80 161 96', 'rgba(18,4,3,.7)', 3); }
    if (i === 4) hair('M118 60 C96 62 84 82 80 122 C68 92 76 50 118 48 C162 50 168 92 158 122 C152 82 142 62 118 60Z', '#6d6a65', 70, 1.0);
    if (i === 5) cloth('M74 104 C68 50 96 36 120 36 C146 36 170 52 162 104 C140 92 98 92 74 104Z', '#2b2e32', 46, 1.5);
    if (i === 6) hair('M74 140 C62 78 90 50 122 50 C160 50 172 86 162 142 C158 112 156 96 146 90 C124 98 98 94 88 86 C80 100 80 122 74 140Z', '#1a1210', 60, .8);
    if (i === 7) { hair('M78 120 C66 92 74 52 112 48 C134 40 168 54 164 84 C168 98 162 110 158 122 C156 104 150 92 142 86 L130 94 L124 80 L108 96 L104 80 L90 98Z', '#54301d', 70, .9);  }
    if (i === 8) { cloth('M72 106 C54 40 92 18 126 20 C174 22 180 70 164 106 C142 84 98 84 72 106Z', '#95753f', 60, .5); line('M74 102 C100 80 138 80 163 102', 'rgba(20,12,4,.7)', 3); line('M92 84 C100 56 126 40 150 40', 'rgba(20,12,4,.45)', 3); }
    /* a cold edge of light on the far side, then the grain of old paint */
    g.save(); g.globalCompositeOperation = 'screen'; g.shadowColor = 'rgba(110,140,155,.9)'; g.shadowBlur = 7; g.globalAlpha = .1; line(`M${cr - 1} 112 C${cr} 142 ${jr + 4} 162 ${jr - 3} 174`, 'rgba(110,140,155,.8)', 1.8); g.restore();
    const im = g.getImageData(0, 0, CW, CH), d = im.data; for (let k = 0; k < d.length; k += 4) { const x = k / 4 % CW, y = k / 4 / CW | 0, n = (R() - .5) * 17 + Math.sin(x * .9 + y * .35) * 1.6, v = 1 - .5 * Math.min(1, Math.hypot((x - 112) / 150, (y - 140) / 185) ** 3), l = d[k] * .32 + d[k + 1] * .5 + d[k + 2] * .18; for (let q = 0; q < 3; q++) d[k + q] = ((d[k + q] * .55 + l * .45) + n) * v; } g.putImageData(im, 0, 0);
    return c.toDataURL('image/jpeg', .9);
  });
}
