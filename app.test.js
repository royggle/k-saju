const test = require("node:test");
const assert = require("node:assert/strict");
const {calculate} = require("./app");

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
