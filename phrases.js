// Phrase boundaries are hand-set so a comment unfolds one readable piece at a time.
const comments = [
  {
    href: "https://omnivorescookbook.com/pork-dumplings/comment-page-4/#comment-251044", lang: "en",
    original: ["These were","absolutely delicious!","It was my first time","making any dumplings","and my first time","eating a dumpling","besides the wonton","in wonton soup…"],
    chinese: ["真的太好吃了！","这是我第一次做饺子，","也是除了","馄饨汤里的馄饨之外，","第一次吃到饺子……"],
  },
  {
    href: "https://omnivorescookbook.com/pork-dumplings/comment-page-3/#comment-238715", lang: "en",
    original: ["This recipe is great!","I substitute mushrooms","instead of shrimp","and it comes out","delicious."],
    chinese: ["这个食谱很棒！","我用蘑菇代替虾，","做出来一样好吃。"],
  },
  {
    href: "https://omnivorescookbook.com/pork-dumplings/comment-page-3/#comment-223519", lang: "en",
    original: ["We have tried","a few different","dumpling recipes","over the years","and never found one","that was to our liking.","We made these today","and the dumplings","were quickly gobbled up."],
    chinese: ["这些年试过","好几个饺子食谱，","都没找到合口味的。","这次做完","很快就被吃光了。"],
  },
  {
    href: "https://omnivorescookbook.com/pork-dumplings/comment-page-3/#comment-221824", lang: "en",
    original: ["It was very good","and full of flavor.","I boiled them","and made the dough","from your recipe.","Everything turned out","just perfect."],
    chinese: ["味道很好，","很足。","我用食谱里的方法","和面、煮饺子，","一切都刚刚好。"],
  },
  {
    href: "https://omnivorescookbook.com/pork-and-chive-dumplings/comment-page-1/#comment-229123", lang: "en",
    original: ["I loved this recipe!","I’ve made it twice","this week now.","I used half ground pork,","half chopped shrimp…","and it was still good!"],
    chinese: ["我很喜欢这个食谱！","这周已经做了两次。","我用一半猪肉馅、","一半切碎的虾……","还是很好吃！"],
  },
  {
    href: "https://omnivorescookbook.com/pork-and-chive-dumplings/comment-page-1/#comment-223733", lang: "en",
    original: ["I made these","for Chinese New Year","as a departure from","my family’s","traditional recipe…","and they were","AMAAAZING.","Everyone loved them!"],
    chinese: ["春节时","我没有照","家里的老食谱做，","而是试了这个……","惊艳极了，","全家人都喜欢！"],
  },
  {
    href: "https://thewoksoflife.com/chinese-beef-dumplings/#comment-514231", lang: "en",
    original: ["Just made these","for CNY,","used premade wrappers","and OMG,","they were amazing!"],
    chinese: ["刚为春节做了这款，","用了现成的饺子皮，","天哪，","太惊艳了！"],
  },
  {
    href: "https://thewoksoflife.com/chinese-beef-dumplings/#comment-528382", lang: "en",
    original: ["Tastes just like","the dumplings","I paid 12 dollars for","at the Chinese take out","last night.","Another hit…"],
    chinese: ["味道就像","昨晚在中餐外卖店","花 12 美元买的饺子。","又一个成功的食谱……"],
  },
  {
    href: "https://thewoksoflife.com/chinese-beef-dumplings/#comment-519284", lang: "en",
    original: ["These cuties tastes","1000% better","than store bought ones…","This is my one and only","go-to dumpling recipe","from now on."],
    chinese: ["这些小可爱","比买来的好吃 1000%……","从今以后，","这就是我唯一会用的","饺子食谱。"],
  },
  {
    href: "https://thewoksoflife.com/pork-dill-dumplings/#comment-539202", lang: "en",
    original: ["Both my Mother and I","are in raptures","with this recipe…","we are Ukrainian…","and we love","the dill flavour."],
    chinese: ["我和妈妈都爱上了","这个食谱……","我们是乌克兰人……","而且很喜欢","莳萝的味道。"],
  },
  {
    href: "https://thewoksoflife.com/chinese-beef-dumplings/#comment-511641", lang: "en",
    original: ["These were nice","but the seasonings","were a bit too subtle","for me so I doubled them","and then really loved","the flavour…"],
    chinese: ["味道不错，","但调味对我来说","有点淡。","我把调料加倍后，","就真的很喜欢","这个味道了……"],
  },
  {
    href: "https://www.eat-this.org/gedaempfte-vegane-dumplings/comment-page-2/#comment-51380", lang: "de",
    original: ["Ich hätte nicht gedacht,","dass man Dumplings","so gut zu Hause","machen kann.","Sie haben super","super gut geschmeckt."],
    chinese: ["没想到在家也能把","Dumplings 做得这么好吃，","味道真的特别特别棒。"],
  },
  {
    href: "https://www.eat-this.org/gedaempfte-vegane-dumplings/comment-page-2/#comment-40723", lang: "de",
    original: ["Die Dumplings waren","mega lecker!","Hat meiner ganzen","Familie geschmeckt."],
    chinese: ["Dumplings 超级好吃！","我全家都喜欢。"],
  },
  {
    href: "https://www.eat-this.org/gedaempfte-vegane-dumplings/comment-page-2/#comment-61032", lang: "de",
    original: ["L E C K E R! …","Wir sind überhaupt","nicht mit der Füllung","ausgekommen und","mussten welche","nachmachen …","die ‚Teigkämme‘","[waren] zu groß."],
    chinese: ["好吃！……","馅料完全不够，","还得再做一份……","吃的时候还发现，","捏出来的面褶太大了。"],
  },
  {
    href: "https://www.eat-this.org/gedaempfte-vegane-dumplings/comment-page-2/#comment-62757", lang: "de",
    original: ["Ich hab mich gestern","an dem Dumplings","probiert und sie","schmecken super lecker!","Ich musste jedoch","eindeutig mehr","Wasser dazugeben…"],
    chinese: ["昨天试着做了 Dumplings，","味道特别棒！","不过面团里","确实得多加些水……"],
  },
];

let commentIndex = 0;
let phraseIndex = 0;

export function nextPhrase() {
  const { href, lang, original, chinese } = comments[commentIndex];
  const inTranslation = phraseIndex >= original.length;
  const text = inTranslation ? chinese[phraseIndex - original.length] : original[phraseIndex];
  phraseIndex += 1;
  if (phraseIndex === original.length + chinese.length) {
    phraseIndex = 0;
    commentIndex = (commentIndex + 1) % comments.length;
  }
  return { href, lang: inTranslation ? "zh-CN" : lang, text };
}
