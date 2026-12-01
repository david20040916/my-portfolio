// 第 2 課：按讚計數  →  網址 /api/likes?id=作品代號
//
//   GET  /api/likes?id=abc  讀這個作品有幾個讚
//   POST /api/likes?id=abc  按讚（同一個人同一個作品一天只算一次）
//
// 每個作品一個數字，存在 Redis 的「likes:作品代號」。INCR 就是「加 1 並回傳新的數字」。

import { redis, ipOf, json } from './_redis.js';

function idOf(request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  return /^[\w-]{1,80}$/.test(id) ? id : null; // 只收英數、底線、連字號，避免亂塞
}

export async function GET(request) {
  const id = idOf(request);
  if (!id) return json({ ok: false, error: '缺少作品代號 id' }, 400);
  try {
    const count = Number(await redis('GET', `likes:${id}`)) || 0;
    return json({ ok: true, count });
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}

export async function POST(request) {
  const id = idOf(request);
  if (!id) return json({ ok: false, error: '缺少作品代號 id' }, 400);
  try {
    // SET ... NX EX 86400：這個 IP 今天還沒按過這個作品才會成功（NX＝不存在才寫，EX＝幾秒後自動刪掉）
    const first = await redis('SET', `liked:${id}:${ipOf(request)}`, '1', 'NX', 'EX', 86400);
    const count = first
      ? await redis('INCR', `likes:${id}`)
      : Number(await redis('GET', `likes:${id}`)) || 0;
    return json({ ok: true, count, already: !first });
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}
