// Draws a small painted bust for a guest from their "look". Cached per guest.
import { KIN_LOOK } from './regions.js';

const cache = new Map();
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, r * f)); g = Math.max(0, Math.min(255, g * f)); b = Math.max(0, Math.min(255, b * f));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
};

export function portrait(look, size = 96) {
  if (!look) return null;
  const key = look.seed + ':' + size;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const S = size / 100;
  g.scale(S, S);
  const k = KIN_LOOK[look.kin] || {};
  const ink = '#1d140d';
  g.lineWidth = 2; g.strokeStyle = ink; g.lineJoin = 'round';
  const path = (fn, fill, stroke = true) => { g.beginPath(); fn(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) g.stroke(); };

  // backdrop: candlelit wash
  const bg = g.createRadialGradient(50, 40, 5, 50, 50, 70);
  bg.addColorStop(0, look.dark ? '#5a5466' : '#e9d3a0'); bg.addColorStop(1, look.dark ? '#22202a' : '#8a6438');
  g.fillStyle = bg; g.fillRect(0, 0, 100, 100);

  const headY = k.short ? 50 : 44, headR = k.short ? 17 : 16;
  // shoulders & clothing
  path(() => { g.moveTo(8, 100); g.bezierCurveTo(12, 74, 30, 68, 50, 68); g.bezierCurveTo(70, 68, 88, 74, 92, 100); g.closePath(); }, look.cloth);
  if (look.fur) path(() => { for (let i = 0; i < 9; i++) { g.moveTo(16 + i * 8, 76 - Math.sin(i) * 2); g.arc(16 + i * 8, 77, 6, Math.PI, 0); } }, '#c8b89a', false);
  path(() => { g.moveTo(40, 70); g.lineTo(50, 86); g.lineTo(60, 70); }, null); // collar
  g.strokeStyle = look.trim; g.lineWidth = 3; g.beginPath(); g.moveTo(38, 71); g.lineTo(50, 88); g.lineTo(62, 71); g.stroke();
  g.lineWidth = 2; g.strokeStyle = ink;
  if (look.job === 'smith' || look.job === 'miner') path(() => g.rect(36, 80, 28, 22), '#5a3a22');
  if (look.job === 'priest') path(() => { g.moveTo(47, 84); g.lineTo(53, 84); g.moveTo(50, 80); g.lineTo(50, 92); }, null);
  if (look.job === 'guard' || look.job === 'sellsword') path(() => { g.moveTo(14, 90); g.quadraticCurveTo(24, 72, 40, 72); g.lineTo(36, 92); g.closePath(); }, '#8a8f96');
  // neck
  path(() => g.rect(44, headY + 12, 12, 12), shade(look.skin, 0.85));

  // back hair (long)
  if (look.hairStyle === 'long') path(() => { g.ellipse(50, headY + 6, headR + 5, headR + 12, 0, Math.PI * 1.05, Math.PI * 1.95, true); }, look.hair);
  if (look.hairStyle === 'braid') path(() => { g.ellipse(50 + headR, headY + 20, 4, 14, -0.3, 0, 7); }, look.hair);

  // ears
  if (k.ears === 'elf') { for (const s of [-1, 1]) path(() => { g.moveTo(50 + s * (headR - 2), headY - 2); g.lineTo(50 + s * (headR + 12), headY - 12); g.lineTo(50 + s * (headR - 1), headY + 6); g.closePath(); }, look.skin); }
  else if (k.cat) { for (const s of [-1, 1]) path(() => { g.moveTo(50 + s * 6, headY - headR + 2); g.lineTo(50 + s * 15, headY - headR - 12); g.lineTo(50 + s * 16, headY - headR + 6); g.closePath(); }, look.skin); }
  else if (!k.construct && !k.snout) { for (const s of [-1, 1]) path(() => g.ellipse(50 + s * headR, headY + 2, 3.5, 5.5, 0, 0, 7), look.skin); }

  // head
  if (k.snout) path(() => { g.ellipse(50, headY, headR, headR + 2, 0, 0, 7); }, look.skin);
  else if (k.construct) path(() => { g.moveTo(50 - headR, headY - headR + 4); g.lineTo(50 - headR + 4, headY - headR); g.lineTo(50 + headR - 4, headY - headR); g.lineTo(50 + headR, headY - headR + 4); g.lineTo(50 + headR - 3, headY + headR); g.lineTo(50 - headR + 3, headY + headR); g.closePath(); }, look.skin);
  else path(() => g.ellipse(50, headY, headR, headR + 3, 0, 0, 7), look.skin);

  // features
  if (k.snout) {
    path(() => { g.ellipse(50, headY + 9, 9, 7, 0, 0, 7); }, shade(look.skin, 1.12));
    g.fillStyle = ink; g.fillRect(46, headY + 7, 2, 2); g.fillRect(52, headY + 7, 2, 2);
    g.strokeStyle = shade(look.skin, 0.7); g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(40 + (i % 3) * 10, headY - 10 + Math.floor(i / 3) * 6, 3, Math.PI, 0); g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = 2;
    if (look.kin === 'dragonborn') for (const s of [-1, 1]) path(() => { g.moveTo(50 + s * 8, headY - headR + 2); g.lineTo(50 + s * 14, headY - headR - 10); g.lineTo(50 + s * 13, headY - headR + 4); }, '#d8ccb0');
  }
  if (k.construct) { g.strokeStyle = shade(look.skin, 0.65); g.beginPath(); g.moveTo(50, headY - headR); g.lineTo(50, headY + headR); g.moveTo(50 - headR + 3, headY + 4); g.lineTo(50 + headR - 3, headY + 4); g.stroke(); g.strokeStyle = ink; }
  // eyes
  g.fillStyle = look.eye;
  if (k.construct) { g.shadowColor = look.eye; g.shadowBlur = 6; g.fillRect(40, headY - 3, 7, 3); g.fillRect(53, headY - 3, 7, 3); g.shadowBlur = 0; }
  else { g.beginPath(); g.ellipse(43, headY - 1, 2, k.cat ? 3 : 2, 0, 0, 7); g.ellipse(57, headY - 1, 2, k.cat ? 3 : 2, 0, 0, 7); g.fill(); }
  if (k.glow) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(50, headY - 8, 6, 0, 7); g.fill(); }
  if (!k.snout && !k.construct) {
    g.strokeStyle = shade(look.skin, 0.6); g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(50, headY + 1); g.lineTo(48, headY + 7); g.lineTo(51, headY + 7); g.stroke(); // nose
    g.beginPath(); g.moveTo(45, headY + 12); g.quadraticCurveTo(50, headY + 14, 55, headY + 12); g.stroke(); // mouth
    g.strokeStyle = ink; g.lineWidth = 2;
  }
  if (k.cat) { g.strokeStyle = '#f4ead8'; g.lineWidth = 1; for (const s of [-1, 1]) for (const d of [-2, 2]) { g.beginPath(); g.moveTo(50 + s * 5, headY + 8); g.lineTo(50 + s * 18, headY + 8 + d); g.stroke(); } g.strokeStyle = ink; g.lineWidth = 2; }
  if (k.tusks) { for (const s of [-1, 1]) path(() => { g.moveTo(50 + s * 5, headY + 13); g.lineTo(50 + s * 6, headY + 7); g.lineTo(50 + s * 8, headY + 13); }, '#f0ead8'); }
  if (k.marks) { g.strokeStyle = '#4a4a46'; g.lineWidth = 2; g.beginPath(); g.moveTo(38, headY - 10); g.lineTo(44, headY + 4); g.moveTo(60, headY - 12); g.lineTo(56, headY - 2); g.stroke(); g.strokeStyle = ink; }

  // beard
  if (look.beard && !k.snout && !k.construct) path(() => { g.moveTo(50 - headR + 2, headY + 4); g.quadraticCurveTo(50, headY + (k.short ? 36 : 28), 50 + headR - 2, headY + 4); g.quadraticCurveTo(50, headY + 14, 50 - headR + 2, headY + 4); }, look.hair);

  // hair on top
  if (look.hairStyle !== 'bald' && !k.snout && !k.construct) {
    path(() => { g.ellipse(50, headY - 6, headR + 1, headR - 4, 0, Math.PI, 0); g.quadraticCurveTo(50 + headR - 4, headY - 10, 50, headY - 12); g.quadraticCurveTo(50 - headR + 4, headY - 10, 50 - headR - 1, headY - 6); }, look.hair);
    if (look.hairStyle === 'topknot') path(() => g.arc(50, headY - headR - 6, 6, 0, 7), look.hair);
  }
  // horns
  if (k.horns) for (const s of [-1, 1]) path(() => { g.moveTo(50 + s * 7, headY - headR + 4); g.quadraticCurveTo(50 + s * 22, headY - headR - 6, 50 + s * 16, headY - headR - 18); g.quadraticCurveTo(50 + s * 14, headY - headR - 4, 50 + s * 12, headY - headR + 6); }, '#3a2a2a');

  // headwear
  const top = headY - headR - 2;
  switch (look.hat) {
    case 'hood': case 'cowl': path(() => { g.moveTo(50 - headR - 8, headY + 18); g.quadraticCurveTo(50 - headR - 6, top - 12, 50, top - 10); g.quadraticCurveTo(50 + headR + 6, top - 12, 50 + headR + 8, headY + 18); g.lineTo(50 + headR - 2, headY + 4); g.quadraticCurveTo(50, top - 2, 50 - headR + 2, headY + 4); g.closePath(); }, look.hat === 'cowl' ? '#e8e0cc' : shade(look.cloth, 0.8)); break;
    case 'fur': path(() => { g.ellipse(50, top + 4, headR + 4, 9, 0, 0, 7); }, '#9a8466'); path(() => g.rect(50 - headR + 1, top - 10, (headR - 1) * 2, 12), '#6a4a2a'); break;
    case 'helm': path(() => { g.ellipse(50, top + 6, headR + 3, headR - 2, 0, Math.PI, 0); g.closePath(); }, '#9aa2ac'); path(() => { g.moveTo(50, top + 6); g.lineTo(50, headY + 6); }, null); break;
    case 'turban': path(() => { g.ellipse(50, top + 2, headR + 5, 12, 0, 0, 7); }, look.cloth === '#f0e6d0' ? '#c9783a' : '#f0e6d0'); g.fillStyle = look.trim; g.beginPath(); g.arc(50, top + 2, 3, 0, 7); g.fill(); break;
    case 'wrap': path(() => { g.ellipse(50, top + 4, headR + 3, 8, 0, 0, 7); }, '#e3d2a8'); break;
    case 'tricorn': path(() => { g.moveTo(50 - headR - 10, top + 6); g.lineTo(50, top - 12); g.lineTo(50 + headR + 10, top + 6); g.quadraticCurveTo(50, top, 50 - headR - 10, top + 6); }, '#2a2420'); break;
    case 'bandana': path(() => { g.ellipse(50, top + 6, headR + 1, 8, 0, Math.PI, 0); g.closePath(); }, '#9a2f2a'); break;
    case 'cap': path(() => { g.ellipse(50, top + 6, headR, 9, 0, Math.PI, 0); g.closePath(); }, shade(look.cloth, 0.7)); break;
    case 'straw': path(() => g.ellipse(50, top + 6, headR + 14, 5, 0, 0, 7), '#d8b86a'); path(() => { g.ellipse(50, top + 4, headR - 3, 9, 0, Math.PI, 0); g.closePath(); }, '#d8b86a'); break;
    case 'feather': path(() => { g.ellipse(50, top + 6, headR + 6, 6, -0.1, 0, 7); }, '#3a2a4a'); path(() => { g.moveTo(58, top); g.quadraticCurveTo(80, top - 20, 76, top - 4); }, '#c9a24a'); break;
    case 'crown': path(() => { g.moveTo(50 - headR + 2, top + 6); g.lineTo(50 - headR + 2, top - 6); g.lineTo(44, top); g.lineTo(50, top - 9); g.lineTo(56, top); g.lineTo(50 + headR - 2, top - 6); g.lineTo(50 + headR - 2, top + 6); g.closePath(); }, '#e3c25a'); break;
    case 'circlet': g.strokeStyle = '#cdd8e4'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(50, headY - 9, headR, 4, 0, Math.PI, 0); g.stroke(); g.fillStyle = '#9ccdf5'; g.beginPath(); g.arc(50, headY - 13, 2.5, 0, 7); g.fill(); break;
    case 'leafcap': path(() => { g.ellipse(50, top + 6, headR, 9, 0, Math.PI, 0); g.closePath(); }, '#4f7a3a'); break;
    default: break;
  }
  cache.set(key, c);
  return c;
}

// Shrinks a user-picked image to a small square portrait data URL.
export function fileToPortrait(file, size = 128) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
      const s = Math.min(img.width, img.height); g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = rej; img.src = url;
  });
}
