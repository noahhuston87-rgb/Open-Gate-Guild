// Shared layout helpers: default Inn, furniture and seats. Grid cell = 5 ft.

let _id = 1;
export const uid = (p = 'id') => p + '_' + Date.now().toString(36) + '_' + (_id++).toString(36) + Math.random().toString(36).slice(2, 6);

export function defaultLayout() {
  const floors = [
    { id: 'f_ground', name: 'Ground floor' },
    { id: 'f_upper', name: 'Guest floor' },
    { id: 'f_cellar', name: 'Cellar' },
  ];
  const rooms = [];
  const add = (floor, x, y, w, h, name, type, extra = {}) => rooms.push({ id: uid('r'), floor, x, y, w, h, name, type, door: 'bottom', ...extra });
  // Ground floor
  add('f_ground', 2, 2, 20, 14, 'The Common Hall', 'hall', { grand: true, door: 'bottom' });
  add('f_ground', 22, 2, 6, 6, 'Kitchen', 'kitchen', { door: 'left' });
  add('f_ground', 22, 8, 6, 6, 'Pantry', 'storage', { door: 'left' });
  add('f_ground', 2, 16, 26, 3, 'Front hall', 'hallway', { door: 'bottom' });
  // Guest floor
  add('f_upper', 2, 9, 34, 3, 'Gallery', 'hallway', { door: 'none' });
  for (let i = 0; i < 6; i++) add('f_upper', 2 + i * 6, 3, 6, 6, 'Room ' + (i + 1), 'guest', { door: 'bottom', quality: i < 4 ? 0 : 1 });
  for (let i = 0; i < 6; i++) add('f_upper', 2 + i * 6, 12, 6, 6, 'Room ' + (i + 7), 'guest', { door: 'top', quality: i < 3 ? 0 : i < 5 ? 1 : 2 });
  add('f_upper', 36, 3, 10, 15, 'Owner\'s Suite', 'suite', { door: 'left', grand: true });
  // Cellar
  add('f_cellar', 2, 2, 26, 16, 'The Bottomless Cellar', 'cellar', { door: 'bottom' });
  return { floors, rooms };
}

// Deterministic pseudo random from a string
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}

// Returns {items:[{k,x,y,w,h}], seats:[{x,y}]} in cell units, absolute.
export function furnish(room) {
  const items = [], seats = [];
  const { x, y, w, h } = room;
  const r = rng(room.id);
  const put = (k, ix, iy, iw = 1, ih = 1, extra = {}) => items.push({ k, x: x + ix, y: y + iy, w: iw, h: ih, ...extra });
  switch (room.type) {
    case 'hall': {
      // Bar counter along the right side, hearth on the top wall, round tables.
      put('bar', w - 3, 1, 1, Math.max(3, h - 5));
      for (let i = 0; i < Math.max(3, h - 5); i += 2) put('stool', w - 4, 1 + i, 1, 1);
      put('hearth', 0, Math.floor(h / 2) - 1, 1, 3);
      put('barrels', w - 2, 1, 1, 3);
      for (let ty = 3; ty + 2 <= h - 1; ty += 4) {
        for (let tx = 3; tx + 2 <= w - 5; tx += 4) {
          put('table', tx, ty, 2, 2);
          for (const [sx, sy] of [[tx - 1, ty], [tx + 2, ty + 1], [tx, ty + 2], [tx + 1, ty - 1]]) {
            if (sx >= 0 && sy >= 0 && sx < w && sy < h) { seats.push({ x: x + sx + 0.5, y: y + sy + 0.5 }); put('chair', sx, sy); }
          }
        }
      }
      break;
    }
    case 'kitchen':
      put('stove', 0, 2, 1, 3); put('worktable', 2, 2, 2, 2); put('barrels', w - 1, 1, 1, 3); put('shelf', 0, h - 1, w, 1);
      break;
    case 'storage': case 'cellar':
      for (let i = 0; i < Math.min(40, (w * h) / 8); i++) {
        const k = r() < 0.5 ? 'crate' : 'barrel';
        put(k, Math.floor(r() * (w - 1)), Math.floor(r() * (h - 1)));
      }
      break;
    case 'guest': case 'resident':
      put('bed', 0, 0, 2, 3); put('chest', 3, 0, 1, 1); put('rug', 1, h - 3, w - 2, 2); put('table', w - 2, h - 2, 1, 1);
      break;
    case 'suite':
      put('bed', 1, 0, 3, 3); put('desk', w - 3, 0, 3, 1); put('rug', 2, 5, w - 4, h - 7); put('chest', 0, h - 1, 2, 1); put('hearth', w - 3, h - 1, 3, 1);
      break;
    case 'facility': {
      const n = (room.facility?.name || '').toLowerCase();
      if (n.includes('smith') || n.includes('forge')) { put('forge', 0, 0, 2, 2); put('anvil', 3, 2, 1, 1); put('rack', w - 1, 0, 1, h); }
      else if (n.includes('alchem') || n.includes('brew')) { put('cauldron', 1, 1, 2, 2); put('worktable', w - 4, 1, 3, 1); put('barrels', 0, h - 1, w, 1); }
      else if (n.includes('stable') || n.includes('kennel')) { for (let i = 0; i + 2 <= w; i += 3) put('stall', i, 0, 2, 3); }
      else if (n.includes('gym') || n.includes('training')) { put('rug', 1, 1, w - 2, h - 2); put('rack', 0, 0, 1, h); }
      else if (n.includes('library') || n.includes('reading')) { put('shelf', 0, 0, w, 1); put('shelf', 0, h - 1, w, 1); put('desk', 2, 2, 3, 1); }
      else if (n.includes('chapel') || n.includes('shrine')) { put('altar', Math.floor(w / 2) - 1, 0, 2, 1); for (let i = 2; i < h - 1; i += 2) put('pew', 1, i, w - 2, 1); }
      else { put('worktable', 1, 1, Math.max(1, w - 2), 1); put('shelf', 0, h - 1, w, 1); }
      break;
    }
    default: break;
  }
  return { items, seats };
}

// The entrance used by NPCs: middle of the hall's bottom wall.
export function entrance(rooms) {
  const hall = rooms.find((r) => r.type === 'hall');
  if (!hall) return null;
  return { floor: hall.floor, x: hall.x + hall.w / 2, y: hall.y + hall.h - 0.5 };
}
