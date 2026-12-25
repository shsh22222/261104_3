// 胴上げの高さ。目印を等間隔に並べて、あいだは対数でつなぐ。
// 高さ p は「目印いくつぶん」。p=0 が地面、p=LANDMARKS.length-1 が行き止まり。
const LY = 9.4607e15; // 1光年（m）

export const LANDMARKS = [
  { id: 'ground', m: 1, name: 'みんなの手', line: '' },
  { id: 'granny', m: 4, name: '二階のおばあちゃん', line: 'あら、こんにちは' },
  { id: 'crow', m: 9, name: '電線のカラス', line: 'カァ（＝高いな）' },
  { id: 'laundry', m: 30, name: '十階のベランダ', line: '洗濯物、よけて！' },
  { id: 'tower', m: 108, name: '通天閣', line: 'わしより上に行くんか' },
  { id: 'hill', m: 290, name: '眉山のてっぺん', line: 'ロープウェイ、抜かれる' },
  { id: 'skytree', m: 634, name: 'スカイツリー', line: '……負けました' },
  { id: 'fuji', m: 3776, name: '富士山', line: '日本一、交代です' },
  { id: 'plane', m: 10000, name: '飛行機', line: '右手に見えますのが、阿呆でございます' },
  { id: 'iss', m: 408000, name: '宇宙ステーション', line: '窓の外に、人が' },
  { id: 'moon', m: 3.844e8, name: '月', line: 'もち、食べてく？' },
  { id: 'mars', m: 2.25e11, name: '火星', line: '侵略を中止します' },
  { id: 'saturn', m: 1.43e12, name: '土星', line: '輪っか、貸そか？' },
  { id: 'star', m: 4.24 * LY, name: 'となりの恒星', line: 'お客さん、四年ぶり' },
  { id: 'galaxy', m: 2.5e6 * LY, name: 'アンドロメダ銀河', line: '（ぐるぐるしている）' },
  { id: 'edge', m: 4.65e10 * LY, name: '宇宙のはし', line: 'この先、行き止まり' },
  { id: 'god', m: 1e12 * LY, name: '神様の家', line: '夜中やで' },
  { id: 'outside', m: 1e16 * LY, name: '画面の外', line: 'ここから先は、まだ作ってません' },
];

export const TOP = LANDMARKS.length - 1;

export function metersAt(p) {
  const q = Math.max(0, Math.min(TOP, p));
  const i = Math.min(TOP - 1, Math.floor(q));
  const f = q - i;
  const a = Math.log(LANDMARKS[i].m);
  const b = Math.log(LANDMARKS[i + 1].m);
  return Math.exp(a + (b - a) * f);
}

// 通りすぎた、いちばん高い目印
export function landmarkAt(p) {
  return LANDMARKS[Math.max(0, Math.min(TOP, Math.floor(p + 0.12)))];
}

const UNITS = [
  [1e16, '京'],
  [1e12, '兆'],
  [1e8, '億'],
  [1e4, '万'],
];

export function bigNumber(n) {
  for (const [u, label] of UNITS) {
    if (n >= u) {
      const v = n / u;
      return (v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v))) + label;
    }
  }
  return n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n));
}

export function formatAltitude(m) {
  if (m < 1000) return `${m < 10 ? Math.round(m * 10) / 10 : Math.round(m)}m`;
  if (m < LY / 10) return `${bigNumber(m / 1000)}km`;
  return `${bigNumber(m / LY)}光年`;
}

export function altitudeOf(p) {
  if (p >= TOP - 0.05) return '測定不能';
  return formatAltitude(metersAt(p));
}
