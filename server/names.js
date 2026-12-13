const FIRST = ['Bram', 'Odessa', 'Tamsin', 'Garrick', 'Wren', 'Holt', 'Isolde', 'Fenwick', 'Marla', 'Corwin', 'Petra', 'Ansel', 'Brisa', 'Dunstan',
  'Elowen', 'Fargo', 'Gilda', 'Hamish', 'Ilse', 'Jory', 'Kesra', 'Lorcan', 'Mabry', 'Nim', 'Orrin', 'Perrin', 'Quill', 'Rosamund', 'Sable', 'Thorne',
  'Ulric', 'Vesna', 'Willa', 'Yorick', 'Zara', 'Bartholomew', 'Cressida', 'Dagny', 'Edda', 'Faelan', 'Grub', 'Hollis', 'Ingrith', 'Jasper', 'Kael'];
const LAST = ['Underbough', 'Ashgrove', 'Coppertoe', 'Fairwind', 'Ironmantle', 'Mossbrook', 'Thistledown', 'Greycastle', 'Brightwater', 'Oakhart',
  'Stonefoot', 'Quickly', 'Hollowell', 'Ravensworth', 'Tallow', 'Blackbriar', 'Merriweather', 'Dunmore', 'Saltmarsh', 'Goodbarrel', 'Hearthwood'];
const KIN = ['human', 'dwarf', 'elf', 'halfling', 'gnome', 'half-orc', 'tiefling', 'dragonborn', 'goliath', 'tabaxi', 'warforged', 'vedalken'];
const JOBS = ['merchant', 'sellsword', 'pilgrim', 'bard', 'farmer', 'courier', 'scholar', 'smith', 'sailor', 'noble', 'hunter', 'priest', 'thief', 'guard'];

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function npcIdentity() {
  return { name: pick(FIRST) + ' ' + pick(LAST), kin: pick(KIN), job: pick(JOBS) };
}
