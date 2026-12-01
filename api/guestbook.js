// 第 1 課：留言板  →  網址 /api/guestbook
//
//   GET  /api/guestbook  讀最新 20 則留言
//   POST /api/guestbook  新增一則留言，送 { name, message }
//
// 資料存在 Redis 的一串清單「guestbook」裡，新的放最前面，最多留 100 則。

import { redis, ipOf, allow, json } from './_redis.js';

const KEY = 'guestbook';

export async function GET() {
  try {
    const rows = await redis('LRANGE', KEY, 0, 19); // 第 0 到第 19 則
    return json({ ok: true, items: rows.map((r) => JSON.parse(r)) });
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim().slice(0, 40);
    const message = String(body.message || '').trim().slice(0, 300);

    // 1. 擋機器人：website 是藏起來的欄位，真人看不到不會填
    if (body.website) return json({ ok: true });
    // 2. 檢查欄位
    if (!name || !message) return json({ ok: false, error: '名字和留言都要填' }, 400);
    // 3. 同一個 IP 10 分鐘最多 3 則
    if (!(await allow(`rate:gb:${ipOf(request)}`, 3, 600))) {
      return json({ ok: false, error: '留言太快了，過幾分鐘再試' }, 429);
    }

    // 4. 存進去：放到清單最前面，再把超過 100 則的舊留言砍掉
    const item = { name, message, at: new Date().toISOString() };
    await redis('LPUSH', KEY, JSON.stringify(item));
    await redis('LTRIM', KEY, 0, 99);
    return json({ ok: true, item });
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}
