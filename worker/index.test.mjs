import test from "node:test";
import assert from "node:assert/strict";
import worker from "./index.js";

const origin = "https://royggle.github.io";
const data = {
  type: "大樹", pillars: ["己卯", "丁丑", "甲子", "甲子"],
  percentages: [37.5, 12.5, 25, 0, 25], fortune: "比肩",
};
const reading = {
  personality: "芯の強さが魅力かも。自分のペースを大切に。",
  love: "会話が弾みそう。好きな曲を紹介してみては。",
  advice: "今日は散歩がおすすめ。新しい道を歩いてみて。",
};

function send(body, run, source = origin, method = "POST") {
  return worker.fetch(new Request("https://example.org/reading", {
    method, headers: { Origin: source, "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }), { AI: { run } });
}

test("四柱と時刻不明の三柱を受け付ける", async () => {
  for (const input of [data, { ...data, type: "甲（大樹）タイプ",
    pillars: ["己卯", "丁丑", "甲子", null], percentages: [33.3, 16.7, 33.3, 0, 16.7] }]) {
    const response = await send(input, (model, options) => {
      assert.equal(model, "@cf/meta/llama-3.3-70b-instruct-fp8-fast");
      assert.deepEqual(JSON.parse(options.messages[1].content), input);
      return { response: JSON.stringify(reading) };
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), reading);
  }
});

test("不正な入力ではAIを呼ばない", async () => {
  for (const input of ["{", null, { ...data, fortune: "不明" }, { ...data, type: "海" },
    { ...data, pillars: ["甲丑", "丁丑", "甲子", null] },
    { ...data, percentages: [0, 0, 0, -1, 101] }, { ...data, extra: true }]) {
    assert.equal((await send(input)).status, 400);
  }
});

test("CORSとプリフライト", async () => {
  const preflight = await send(undefined, undefined, origin, "OPTIONS");
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), origin);
  const denied = await send(data, undefined, origin + ".example.org");
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.has("Access-Control-Allow-Origin"), false);
});

test("AIの例外や不完全な出力はJSONの500に変換する", async () => {
  for (const run of [() => { throw Error("internal"); }, () => ({ response: {} }),
    () => ({ response: { ...reading, love: "一文だけ。" } })]) {
    const response = await send(data, run);
    assert.equal(response.status, 500);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
    assert.ok((await response.json()).error);
  }
});
