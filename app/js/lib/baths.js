// 今日の湯（季節湯）。銭湯で広く行われてきた例の一つ。地域や浴場によって異なる。
// water は湯の色（湯船の図とホームの光）、odai は湯けむりで「何が立ちのぼりますか」と問うときのお題。

export const SEASONAL_BATHS = [
  { month: 1, name: '松湯', kana: 'まつゆ', scent: '松葉の青い香り', water: 'rgba(104, 150, 120, 0.42)', odai: '松の葉の、細い影' },
  { month: 2, name: '大根湯', kana: 'だいこんゆ', scent: '干した葉の、日なたの匂い', water: 'rgba(196, 204, 168, 0.40)', odai: '冬の畑に残った、白いもの' },
  { month: 3, name: 'よもぎ湯', kana: 'よもぎゆ', scent: '摘みたての草の香り', water: 'rgba(118, 160, 104, 0.42)', odai: '春の土手で、誰かが笑っている' },
  { month: 4, name: '桜湯', kana: 'さくらゆ', scent: '花びらの、かすかな甘さ', water: 'rgba(228, 170, 182, 0.40)', odai: '散りぎわの、ひとひら' },
  { month: 5, name: '菖蒲湯', kana: 'しょうぶゆ', scent: 'まっすぐな葉の、すっとした香り', water: 'rgba(110, 168, 150, 0.42)', odai: '空へまっすぐ伸びるもの' },
  { month: 6, name: 'どくだみ湯', kana: 'どくだみゆ', scent: '雨の庭の、深い緑の匂い', water: 'rgba(92, 138, 118, 0.44)', odai: '雨の庭の、白い十字' },
  { month: 7, name: '桃の葉湯', kana: 'もものはゆ', scent: '夏のはじまりの、やわらかな香り', water: 'rgba(232, 176, 150, 0.40)', odai: '夕立のあとの、匂い' },
  { month: 8, name: 'はっか湯', kana: 'はっかゆ', scent: 'すうっと通る、涼しい香り', water: 'rgba(140, 206, 204, 0.40)', odai: '夜の風鈴が、何かを言っている' },
  { month: 9, name: '菊湯', kana: 'きくゆ', scent: '秋の日だまりの香り', water: 'rgba(222, 196, 112, 0.42)', odai: '長い影の先に、いるもの' },
  { month: 10, name: '生姜湯', kana: 'しょうがゆ', scent: '指先まで届く、ぴりっとした温かさ', water: 'rgba(214, 160, 92, 0.42)', odai: '指先まで届く温かさの、色' },
  { month: 11, name: 'みかん湯', kana: 'みかんゆ', scent: '橙色の皮の、甘い香り', water: 'rgba(236, 156, 80, 0.42)', odai: 'こたつの上の、橙色のまるいもの' },
  { month: 12, name: '柚子湯', kana: 'ゆずゆ', scent: '湯に浮かぶ柚子の、明るい香り', water: 'rgba(232, 198, 84, 0.44)', odai: '湯に浮かぶ、黄色いまるいもの' },
];

/** 冬至（目安）: 12月21日か22日。年によって前後するため、21日〜22日を「冬至の柚子湯」とする。 */
function isToji(date) {
  return date.getMonth() === 11 && (date.getDate() === 21 || date.getDate() === 22);
}

/**
 * @returns {{ name: string, kana: string, scent: string, water: string, odai: string, special: string|null }}
 */
export function bathFor(date = new Date()) {
  const b = SEASONAL_BATHS[date.getMonth()];
  let special = null;
  if (isToji(date)) special = '冬至の柚子湯。一年でいちばん夜の長い日に。';
  else if (date.getMonth() === 4 && date.getDate() === 5) special = '端午の菖蒲湯。';
  else if (date.getMonth() === 0 && date.getDate() <= 7) special = '松の内の湯。';
  else if (date.getMonth() === 8 && date.getDate() === 9) special = '重陽の菊湯。';
  return { ...b, special };
}
