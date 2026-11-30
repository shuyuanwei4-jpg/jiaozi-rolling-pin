// Match known terms locally. Keep the visitor's original spelling outside each match.
const chineseTerms = [
  "色情", "淫秽", "淫乱", "淫荡", "淫片", "黄片", "裸聊", "裸照", "约炮", "做爱", "性交",
  "强奸", "轮奸", "性侵", "性虐", "招嫖", "嫖娼", "卖淫", "援交", "幼女色情",
  "杀人", "杀了你", "杀死你", "杀光", "屠杀", "虐杀", "肢解", "分尸", "砍死", "捅死", "灭门", "斩首",
  "毒品", "贩毒", "制毒", "吸毒", "冰毒", "海洛因", "买枪", "卖枪", "贩枪", "炸弹制作",
  "赌博", "赌钱", "地下赌场", "洗钱", "贩卖人口", "人口贩卖", "电信诈骗",
];
const englishTerms = [
  "porn", "porno", "pornography", "pornographic", "child porn", "nudes", "sexting", "sex trafficking",
  "fuck", "fucking", "rape", "raping", "gang rape", "behead", "beheading", "dismember", "dismemberment",
  "kill you", "kill yourself", "murder", "mass murder", "sell drugs", "buy drugs", "buy cocaine",
  "buy heroin", "sell meth", "drug trafficking", "human trafficking", "illegal gambling", "money laundering",
];
const simplified = {
  穢: "秽", 亂: "乱", 蕩: "荡", 黃: "黄", 約: "约", 愛: "爱", 強: "强", 姦: "奸", 輪: "轮",
  賣: "卖", 殺: "杀", 屍: "尸", 滅: "灭", 門: "门", 斬: "斩", 販: "贩", 製: "制", 買: "买",
  槍: "枪", 彈: "弹", 賭: "赌", 錢: "钱", 場: "场", 電: "电", 詐: "诈", 騙: "骗",
};
const gap = "[\\p{P}\\p{Z}\\p{Cf}\\p{M}\\s*]*";
const chinese = chineseTerms.sort((a, b) => b.length - a.length).map(term => [...term].join(gap));
const english = englishTerms.sort((a, b) => b.length - a.length).map(term =>
  term.split(" ").map(word => [...word].join("\\p{Cf}*")).join("[\\p{P}\\p{Z}\\p{Cf}\\s]+")
);
const blocked = new RegExp(chinese.join("|") + "|\\b(?:" + english.join("|") + ")\\b", "giu");

export function filterComment(value) {
  const text = value.trim();
  if (!/[^\s\p{Cf}\p{M}]/u.test(text)) return "";
  // Every substitution keeps its UTF-16 length, so offsets also apply to the original.
  const comparable = text.replace(/[^\x00-\x7F]/gu, char => {
    const code = char.codePointAt(0);
    if (code >= 0xff01 && code <= 0xff5e) return String.fromCharCode(code - 0xfee0);
    return simplified[char] || char;
  });
  let output = "", start = 0;
  for (const match of comparable.matchAll(blocked)) {
    output += text.slice(start, match.index) + "•••";
    start = match.index + match[0].length;
  }
  return output + text.slice(start);
}
