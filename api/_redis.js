// 跟資料庫（Upstash Redis）說話的小工具。檔名開頭是底線，Vercel 不會把它當成一個網址。
//
// Redis 是一種很簡單的資料庫：每筆資料有一個「名字」（key），可以存一個字、一個數字、或一串清單。
// 這裡不用任何套件，直接用 fetch 把指令送過去，例如 ['INCR', 'likes:abc'] 就是「把 likes:abc 加 1」。
//
// 網址和密碼不寫在程式裡：在 Vercel 後台接好 Upstash 之後，會自動變成環境變數。

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

/** 送一個指令，回傳結果。例：await redis('GET', 'likes:abc') */
export async function redis(...command) {
  if (!url || !token) throw new Error('還沒接資料庫：到 Vercel 專案的 Storage 接 Upstash Redis');
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

/** 訪客的 IP（用來擋同一個人狂按、狂留言） */
export function ipOf(request) {
  return (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
}

/** 同一個 IP 在 seconds 秒內最多 max 次；超過回傳 false */
export async function allow(key, max, seconds) {
  const n = await redis('INCR', key);
  if (n === 1) await redis('EXPIRE', key, seconds);
  return n <= max;
}

/** 回傳 JSON；出錯時帶 error 欄位 */
export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}
