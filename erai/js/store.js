// 連の名簿と号外は、この端末の中だけにしまう。
const KEY = 'eraikoccha-v1';
const MAX = 400;

const blank = () => ({ v: 1, name: '', sound: null, ai: false, members: [], best: null, last: 0 });

let mem = null;
export let canSave = true;

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    return raw && typeof raw === 'object' ? { ...blank(), ...raw, members: Array.isArray(raw.members) ? raw.members : [] } : blank();
  } catch {
    return blank();
  }
}

export function data() {
  if (!mem) mem = read();
  return mem;
}

export function save(patch = {}) {
  Object.assign(data(), patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(mem));
    canSave = true;
  } catch {
    canSave = false;
  }
  return mem;
}

export function addMember(m) {
  const d = data();
  d.members.push(m);
  if (d.members.length > MAX) d.members.splice(0, d.members.length - MAX);
  if (!d.best || m.p > d.best.p) d.best = { p: m.p, landmark: m.landmark, altitude: m.altitude };
  return save();
}

export function removeMember(id) {
  const d = data();
  d.members = d.members.filter((m) => m.id !== id);
  return save();
}

export function wipe() {
  mem = blank();
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* しまえない端末では、消すものもない */
  }
}

// 最近つかったネタ。続けて出さないため
export function recentLines(n = 6) {
  return data()
    .members.slice(-n)
    .flatMap((m) => [m.art?.head, m.art?.sub, m.art?.note, m.art?.ad?.text, ...(m.art?.reacts || []).map((r) => r.line)])
    .filter(Boolean);
}

// ローカル時刻の暦日で数える
export function daysBetween(a, b) {
  const d = (x) => {
    const t = new Date(x);
    return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  };
  return Math.round((d(b) - d(a)) / 86400000);
}
