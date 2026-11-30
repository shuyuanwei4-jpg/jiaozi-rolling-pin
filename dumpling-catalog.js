const varieties = [
  ["薄皮鲜虾饺", "shrimp-dumpling"],
  ["潮汕鱼饺", "chaoshan-fish"],
  ["户县辣子疙瘩", "huxian-chili"],
  ["回宝珍饺子", "huibaozhen"],
  ["老蔡记蒸饺", "laocaiji-steamed"],
  ["荔浦芋角", "lipu-taro"],
  ["蓬莱鱼馅水饺", "penglai-fish"],
  ["清明艾饺", "qingming-mugwort"],
  ["三河米饺", "sanhe-rice"],
  ["沙木波萨", "samosa"],
  ["苏州圆笼蟹黄蒸饺", "suzhou-crab-roe"],
  ["太极水饺", "taiji"],
  ["王麻子锅贴", "wangmazi-potsticker"],
  ["西安饺子宴", "xian-banquet"],
  ["钟水饺", "zhong-dumpling"],
];

export const dumplingCatalog = varieties.map(([name, file]) => ({
  name,
  model: new URL(`./assets/${file}.glb`, import.meta.url).href,
  poster: new URL(`./assets/${file}.webp`, import.meta.url).href,
}));
