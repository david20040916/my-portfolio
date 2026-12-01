# 後端入門：留言板＋按讚（Vercel ＋ Upstash Redis）

網站本來只給人「看」。這裡讓它會「記事」：訪客留言、按讚，重新整理後還在，別人也看得到。

```
瀏覽器（前端）            Vercel（後端 API）              Upstash Redis（資料庫）
按「留言」 ── POST ──►  /api/guestbook  ── LPUSH ──►  guestbook（一串留言）
打開聯絡頁 ── GET  ──►  /api/guestbook  ── LRANGE ─►  讀最新 20 則
按 ♥     ── POST ──►  /api/likes?id=… ── INCR ───►  likes:作品代號（一個數字）
```

| 檔案 | 做什麼 |
|---|---|
| `api/guestbook.js` | 第 1 課：留言板。GET 讀最新 20 則、POST 新增一則（擋機器人、同一個 IP 10 分鐘最多 3 則、最多留 100 則） |
| `api/likes.js` | 第 2 課：按讚。GET 讀讚數、POST 加 1（同一個人同一個作品一天只算一次） |
| `api/_redis.js` | 跟資料庫說話的小工具。底線開頭，Vercel 不會把它變成網址 |
| `src/shared/Guestbook.astro` | 留言板畫面，放在聯絡頁表單下面（10 種風格都有） |
| `src/shared/LikeButton.astro` | 浮在作品頁右下角的 ♥ 按鈕 |

只有放 **Vercel** 才能用（GitHub Pages 只能放靜態檔，沒有後端）。費用：Vercel Hobby 和 Upstash 免費方案就夠，個人作品集用得到的量遠低於上限。

## 步驟

### 1. 拿新程式（已經有網站的人）

網站在 `site/`，貼給 OpenCode：

```
加留言板＋按讚（網站在 site/）：
1 cd site && npx -y degit contactwport/wport-ai-starter-kit/templates/website/astro/api api --force
2 cd site && npx -y degit contactwport/wport-ai-starter-kit/templates/website/astro/src/shared src/shared --force
3 site.config.mjs 的 lang 上面加一行：backend: 'vercel',
4 看 site.config.mjs 的 theme，打開 src/themes/<theme>/pages/Project.astro：
  第 1 行 --- 下面加：import LikeButton from '../../../shared/LikeButton.astro';
  最後的 </Layout> 上面加：<LikeButton id={entry.id} />
5 cd site && npm run build
不要改其他檔案
```

新開的網站（從最新範本複製）已經有這些，只要做第 3 行。

### 2. 在 Vercel 接資料庫（交給 AI，你只按一次同意）

```
接資料庫（網站在 site/）：
1 cd site && vercel link --yes --project my-portfolio
2 cd site && vercel integration add upstash/upstash-kv --billing-plan free --meta primaryRegion=hnd1
  # 出現 action_required：把網址給我，我按同意後，你再跑一次第 2 行
3 cd site && vercel env ls      # 要看到 KV_REST_API_URL、KV_REST_API_TOKEN
- 不要把 .env.local 的內容印出來，也不要推上 GitHub
```

- 第 2 行在 Vercel 開一個免費的 Upstash Redis（`hnd1`＝東京），接到你的專案，網址和密碼自動變成環境變數。
- 每個 Vercel 帳號**第一次**會回 `action_required` 和一個網址：本人在瀏覽器按同意條款（AI 不能代按），再重跑第 2 行。成功會看到 `Success! … provisioned`、`successfully connected`。
- 也可以在網頁點：專案 → Storage → Create Database → Upstash for Redis → Free。

### 3. 上線、測試

```
上線（網站在 site/）：
1 cd site && vercel --prod --yes
最後給我網址，加上 /contact/
```

- 聯絡頁最下面留一則言 → 重新整理還在 → 用手機打開也看得到
- 作品頁右下角按 ♥ → 數字加 1；再按一次不會再加（一天一次）
- Upstash 後台（Vercel Storage 點進資料庫 → Open in Upstash → Data Browser）看得到 `guestbook`、`likes:作品代號`

## 程式怎麼讀

**留言（POST）**：檢查欄位 → 擋機器人 → 限制次數 → 存進去。

```js
await redis('LPUSH', 'guestbook', JSON.stringify(item)); // 放到清單最前面
await redis('LTRIM', 'guestbook', 0, 99);                // 只留 100 則
```

**讀留言（GET）**：`redis('LRANGE', 'guestbook', 0, 19)` 拿第 0 到第 19 則。

**按讚**：`redis('INCR', 'likes:作品代號')` 加 1 並回傳新的數字。
「一天只算一次」用 `SET liked:作品:IP 1 NX EX 86400`：NX＝還沒有才寫，EX＝86400 秒後自動刪。

**畫面**：前端用 `fetch('/api/guestbook')` 拿資料，用 `textContent` 放進畫面（別人留的 HTML 不會被執行）。

## 卡住了

| 看到 | 原因 |
|---|---|
| 留言讀不到：還沒接資料庫 | 第 2 步沒成功（還沒按同意？），或做完沒重新部署（再跑一次 `vercel --prod --yes`） |
| 第 2 行：Billing plan not found: free | 這個 Vercel 帳號已經有一個免費 Upstash 庫（一個帳號只能一個）。用 `vercel integration list` 找出來，接到這個專案或刪掉舊的 |
| 留言讀不到：Unexpected token… / 404 | `api/` 不在 `site/` 裡，或網站不是放在 Vercel |
| 聯絡頁沒有留言板、作品頁沒有 ♥ | `site.config.mjs` 沒有 `backend: 'vercel'`，或改完沒重新 build／部署 |
| 按讚數字不會變 | 同一個人同一個作品一天只算一次，換手機（行動網路）試 |
| 留言太快了 | 同一個 IP 10 分鐘最多 3 則，等一下再試 |
| 本機 `npm run dev` 留言板讀不到 | 正常：本機沒有 `/api`。要在本機試，用 `vercel dev`（先 `vercel env pull` 拿資料庫設定） |
