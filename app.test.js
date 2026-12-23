const test = require("node:test");
const assert = require("node:assert/strict");
const {calculate,tenGod,dailyFortune,shareOptions,shareInstagram} = require("./app");

test("甲子日と四柱の五行", () => {
  const reading = calculate(2000,1,7,0);
  assert.deepEqual(reading.pillars, ["己卯","丁丑","甲子","甲子"]);
  assert.deepEqual(reading.percentages,[37.5,12.5,25,0,25]);
});

test("基準日前と閏日をまたぐ60日周期", () => {
  assert.equal(calculate(2000,1,6).pillars[2],"癸亥");
  assert.equal(calculate(2000,3,7).pillars[2],"甲子");
});

test("時柱と0時の日替わり", () => {
  assert.equal(calculate(2000,1,7,0,59).pillars[3],"甲子");
  assert.equal(calculate(2000,1,7,1).pillars[3],"乙丑");
  assert.equal(calculate(2000,1,7,22,59).pillars[3],"乙亥");
  assert.deepEqual(calculate(2000,1,7,23).pillars.slice(2),["甲子","甲子"]);
  assert.deepEqual(calculate(2000,1,8,0).pillars.slice(2),["乙丑","丙子"]);
});

test("時刻不明は正午で年柱と月柱を判定し、六字で集計", () => {
  const reading = calculate(2024,2,4);
  assert.equal(reading.boundary,true);
  assert.equal(reading.pillars[3],null);
  assert.deepEqual(reading.pillars.slice(0,2),["癸卯","乙丑"]);
  assert.deepEqual(calculate(2000,1,7).percentages,[33.3,16.7,33.3,0,16.7]);
});

test("無効な日時", () => {
  for(const args of [[1900,2,29],[2023,4,31],[2024,3,1,24],[2024,1,1,10,60]])
    assert.throws(()=>calculate(...args), RangeError);
});

const dates = [[6,5,49],[4,17,27],[5,11,23],[4,16,2],[5,9,10],[5,13,10],
  [6,23,20],[7,9,9],[7,12,11],[8,4,0],[7,7,20],[7,0,17]];
const months = "甲子 乙丑 丙寅 丁卯 戊辰 己巳 庚午 辛未 壬申 癸酉 甲戌 乙亥 丙子".split(" ");
dates.forEach(([d,h,m],i)=>test(`2024年${i+1}月の節入り前後`,()=>{
  for(const delta of [-1,0]) {
    const minutes = h*60+m+delta;
    const result = calculate(2024,i+1,d,Math.floor(minutes/60),minutes%60);
    const index = i+1+delta;
    assert.deepEqual(result.pillars.slice(0,2),[index<2?"癸卯":"甲辰",months[index]]);
  }
}));

test("日干ごとに甲から癸までの十神を判定する", () => {
  const stems = "甲乙丙丁戊己庚辛壬癸";
  const expected = [
    "比肩 劫財 食神 傷官 偏財 正財 偏官 正官 偏印 印綬",
    "劫財 比肩 傷官 食神 正財 偏財 正官 偏官 印綬 偏印",
    "偏印 印綬 比肩 劫財 食神 傷官 偏財 正財 偏官 正官",
    "印綬 偏印 劫財 比肩 傷官 食神 正財 偏財 正官 偏官",
    "偏官 正官 偏印 印綬 比肩 劫財 食神 傷官 偏財 正財",
    "正官 偏官 印綬 偏印 劫財 比肩 傷官 食神 正財 偏財",
    "偏財 正財 偏官 正官 偏印 印綬 比肩 劫財 食神 傷官",
    "正財 偏財 正官 偏官 印綬 偏印 劫財 比肩 傷官 食神",
    "食神 傷官 偏財 正財 偏官 正官 偏印 印綬 比肩 劫財",
    "傷官 食神 正財 偏財 正官 偏官 印綬 偏印 劫財 比肩"
  ];
  expected.forEach((row,i)=>row.split(" ").forEach((god,j)=>
    assert.equal(tenGod(stems[i],stems[j]),god,stems[i]+stems[j])));
});

test("日本時間0時に今日の日柱と十神が切り替わる", () => {
  const midnight = Date.UTC(2000,0,6,15);
  assert.equal(dailyFortune("甲",midnight-1).detail,"日柱 癸亥　十神 印綬");
  assert.equal(dailyFortune("甲",midnight).detail,"日柱 甲子　十神 比肩");
  assert.equal(dailyFortune("甲",midnight).heading,"今日の運勢（1月7日）");
});

test("全十神に全体運・恋愛・仕事の文章がある", () => {
  for (const stem of "甲乙丙丁戊己庚辛壬癸") {
    const {items} = dailyFortune(stem,Date.UTC(2000,0,7));
    assert.deepEqual(items.map(([label])=>label),["全体運","恋愛","仕事"]);
    for (const [,message] of items) assert.ok(message.trim());
  }
});

test("SNSと端末共有には日干タイプの短文と固定URLだけを渡す", () => {
  const options = shareOptions("甲（大樹）タイプ");
  const text = "K-SAJUで診断したら甲（大樹）タイプでした！";
  const url = "https://royggle.github.io/k-saju/";
  assert.deepEqual(options.native,{text,url});
  assert.equal(options.line,"https://line.me/R/msg/text/?"+encodeURIComponent(text+"\n"+url));
  assert.deepEqual(options.instagram,{text:text+"\n"+url,url:"https://www.instagram.com/"});
  for (const [link,endpoint,params] of [
    [options.x,"https://twitter.com/intent/tweet",{text,url}],
    [options.threads,"https://www.threads.net/intent/post",{text:text+"\n"+url}],
  ]) {
    const parsed = new URL(link);
    assert.equal(parsed.origin+parsed.pathname,endpoint);
    assert.deepEqual([...parsed.searchParams],Object.entries(params));
  }
});

test("Instagramはコピー完了後に投稿先を開く", async () => {
  const {instagram} = shareOptions("甲（大樹）タイプ");
  const events = [];
  const tab = {location:{replace:url=>events.push(url)}};
  const opened = await shareInstagram(instagram,async (text,message) => {
    assert.equal(text,instagram.text);
    assert.match(message,/コピーしました/);
    await Promise.resolve();
    events.push("copied");
    return true;
  },() => tab);
  assert.equal(opened,true);
  assert.equal(tab.opener,null);
  assert.deepEqual(events,["copied",instagram.url]);
});

test("Instagramでコピー失敗時は空タブを閉じ、ポップアップ拒否時も手動共有に戻る", async () => {
  const {instagram} = shareOptions("甲（大樹）タイプ");
  let closed = false;
  assert.equal(await shareInstagram(instagram,async () => false,() => ({
    close() { closed = true; }
  })),false);
  assert.equal(closed,true);
  assert.equal(await shareInstagram(instagram,async () => true,() => null),false);
});
