import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { defaultLayout } from '../public/js/layout.js';

export const DATA_DIR = process.env.OGG_DATA_DIR ||
  (process.env.APPDATA ? path.join(process.env.APPDATA, 'OpenGateGuild') : path.join(os.homedir(), '.open-gate-guild'));
fs.mkdirSync(DATA_DIR, { recursive: true });
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const KEY_FILE = path.join(DATA_DIR, 'owner.key');

export function ownerKey() {
  if (!fs.existsSync(KEY_FILE)) fs.writeFileSync(KEY_FILE, crypto.randomBytes(18).toString('base64url'));
  return fs.readFileSync(KEY_FILE, 'utf8').trim();
}

export function freshState() {
  const { floors, rooms } = defaultLayout();
  return {
    version: 1,
    inn: {
      name: 'The Hearthbound Inn', ownerName: 'Sash Gate', level: 13, conMod: 6, classLevel: 10, pb: 5,
      bank: 0, lifetime: 0, fedToday: 0, peakTier: 1, bought: {}, coin: 0, reagents: 10, mendingPool: 100,
      dead: false, strain: false,
    },
    tavern: { open: false, rate: 3, speed: 1, drinkMax: 3, paused: false, region: 'crossroads', district: 'common', rateMin: 1, rateMax: 5, stayMin: 30, stayMax: 120, purse: 1 },
    clock: { day: 1, minute: 8 * 60 },
    floors, rooms,
    tokens: [{ id: 't_owner', floor: 'f_ground', x: 17.5, y: 14.5, name: 'Sash Gate', color: '#3b4f66', owner: 'owner', kind: 'gm' }],
    quests: [
      { id: 'q_welcome', title: 'Clear the cellar rats', body: 'Something big has been gnawing the mead barrels in the Bottomless Cellar. Find it.', reward: '25 gp and free drinks for a week', poster: 'The Owner', status: 'open', taker: null, color: 0 },
    ],
    residents: [], items: [], orders: [], tabs: {}, log: [], players: {},
    invite: { status: 'off', url: null },
    stats: { served: 0, revenueToday: 0, nightsRented: 0 },
  };
}

export function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    const base = freshState();
    // quiet days used to leave a "0 orders served" line each; they're dropped on load
    if (Array.isArray(s.log)) s.log = s.log.filter((e) => !/^Day \d+ closes: 0 orders served, 0 cp taken\.$/.test(e.text || ''));
    return { ...base, ...s, inn: { ...base.inn, ...s.inn }, tavern: { ...base.tavern, ...s.tavern }, invite: { status: 'off', url: null } };
  } catch { return freshState(); }
}

let saveTimer = null;
export function saveNow(state) {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  const copy = { ...state, tokens: state.tokens.filter((t) => t.kind !== 'npc'), invite: undefined };
  fs.writeFileSync(STATE_FILE + '.tmp', JSON.stringify(copy));
  fs.renameSync(STATE_FILE + '.tmp', STATE_FILE);
}
export function scheduleSave(state) {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveNow(state); }, 2000);
}
