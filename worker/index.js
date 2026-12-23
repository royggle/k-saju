const origin = "https://royggle.github.io";
const stems = "甲乙丙丁戊己庚辛壬癸";
const branches = "子丑寅卯辰巳午未申酉戌亥";
const names = ["大樹", "草花", "太陽", "灯火", "山", "大地", "鋼", "宝石", "海", "雨"];
const gods = ["比肩", "劫財", "食神", "傷官", "偏財", "正財", "偏官", "正官", "偏印", "印綬"];
const pairs = new Set(Array.from({ length: 60 }, (_, i) => stems[i % 10] + branches[i % 12]));

function valid(data) {
  if (!data || typeof data !== "object" || Object.keys(data).length !== 4) return false;
  const { type, pillars, percentages, fortune } = data;
  if (!gods.includes(fortune) || !Array.isArray(pillars) || pillars.length !== 4 ||
      !pillars.every((p, i) => pairs.has(p) || (i === 3 && p === null))) return false;

  const stem = pillars[2][0];
  const name = names[stems.indexOf(stem)];
  if (type !== name && type !== stem + "（" + name + "）タイプ") return false;

  // 五行それぞれを小数第1位に丸めた合計の誤差を許容する。
  return Array.isArray(percentages) && percentages.length === 5 &&
    percentages.every(n => Number.isFinite(n) && n >= 0 && n <= 100) &&
    Math.abs(percentages.reduce((sum, n) => sum + n, 0) - 100) <= 0.25;
}

const instructions = `四柱推命を楽しむための、親しみやすく前向きなエンタメ調の日本語の鑑定を書いてください。
type は日干タイプ、pillars は年・月・日・時の順（null は不明）、percentages は木火土金水の順の割合、fortune は今日の十神です。
日干と五行から性格の魅力、恋愛での小さな工夫、今日の十神から気軽に試せる行動を提案してください。
不安をあおらず、性格や未来を断定せず、「〜かもしれません」「〜してみては」など柔らかく伝えてください。
性格を personality、恋愛を love、今日のアドバイスを advice とするJSONオブジェクトだけを出力してください。
各値は「。」で終わる短い文を2〜3文つなげた文字列にしてください。見出しやMarkdownは不要です。`;

async function generate(ai, data) {
  const result = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
    messages: [
      { role: "system", content: instructions },
      { role: "user", content: JSON.stringify(data) },
    ],
  });
  const raw = result.response ?? result.output?.find(item => item.type === "message")
    ?.content?.find(part => part.type === "output_text")?.text;
  const reading = typeof raw === "string" ? JSON.parse(raw) : raw;
  const { personality, love, advice } = reading;
  for (const section of [personality, love, advice]) {
    const sentences = typeof section === "string" ? section.trim().split(/[。！？!?]+/u) : [];
    if (sentences.pop() !== "" || sentences.length < 2 || sentences.length > 3 ||
        !sentences.every(sentence => /[ぁ-んァ-ン一-龯]/u.test(sentence))) {
      throw new Error("Invalid reading");
    }
  }
  return { personality, love, advice };
}

export default {
  async fetch(request, env) {
    const headers = { Vary: "Origin" };
    const error = (status, message) => Response.json({ error: message }, { status, headers });
    const source = request.headers.get("Origin");
    if (source !== null && source !== origin) return error(403, "許可されていないアクセスです。");
    if (source === origin) headers["Access-Control-Allow-Origin"] = origin;
    if (new URL(request.url).pathname !== "/reading") return error(404, "ページが見つかりません。");
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        ...headers,
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "Content-Type",
      } });
    }
    if (request.method !== "POST") {
      headers.Allow = "POST, OPTIONS";
      return error(405, "POSTを使用してください。");
    }
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return error(400, "JSONを送信してください。");
    }
    const data = await request.json().catch(() => null);
    if (!valid(data)) return error(400, "鑑定データを確認してください。");
    try {
      return Response.json(await generate(env.AI, data), { headers });
    } catch {
      return error(500, "鑑定文を生成できませんでした。時間をおいて再度お試しください。");
    }
  },
};
