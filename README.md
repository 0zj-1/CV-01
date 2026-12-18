# LIN ZIJING Portfolio

Next.js 個人作品網站，包含滾動文字首頁、六個初始作品 demo，以及以 Cloudflare D1 儲存資料的作品後台。正式網站部署在 Cloudflare Workers。

## 本機啟動

需要 Node.js 22 或以上版本。

```sh
npm ci
npx wrangler d1 migrations apply cv01-portfolio --local
npm run dev:vinext
```

首頁：http://127.0.0.1:3001/

後台：http://127.0.0.1:3001/admin

正式首頁：https://cv01-portfolio.0zjcszwsmqs.workers.dev/

正式後台：https://cv01-portfolio.0zjcszwsmqs.workers.dev/admin

先看 [後台操作與資料備份指南](docs/ADMIN.md)。

## 修改位置

- 在 `/admin` 依序填寫基本資料、上傳素材、調整畫布卡片、編排詳情頁。上傳只寫入素材儲存空間，按儲存才套用至作品。開啟「公開顯示」並發布後才會加入畫布。
- 新增或更換封面預設使用「原圖比例」，不裁切。需要局部構圖可選 3:2、4:5 或 1:1，再調整縮放與位置。
- 在「畫布順序 → 管理分類」新增、改名或刪除分類，填寫中英文名稱及網址後綴，用 ↑↓ 調整前台分類順序，再按「儲存分類」。修改網址後請更新分享連結。刪除分類會保留作品，重建同名分類需重新勾選作品。
- 在「基本資料 → 作品分類」勾選一個或多個分類並儲存。已發布作品都會列入「全部作品」，不勾選任何分類可讓作品只在全站清單出現。詳情頁「類型說明」只用於顯示。
- 在左側「畫布順序」切換全部或個別分類，用 ↑↓ 排序。每份清單獨立儲存，即時套用至畫布、目錄和下一件作品。新加入的作品會排在該分類末尾。
- 分類網址可直接分享。品牌用 `/brand`，3D 用 `/3d`，平面設計用 `/graphic`，創意編程用 `/code`。每個網址都從完整首頁開始，僅改變作品區的預設分類。加上 `#selected-works` 可直達畫布，`?view=index#selected-works` 可直達目錄。首頁 `/` 保留 3D 封面與全部作品。
- 自訂分類存放於 D1 settings 的 categories，預設分類與舊作品的初始分組在 `lib/categories.ts`。作品 JSON 的 `categoryOrder` 以固定分類 ID 為鍵、順序為值。舊資料缺少這個欄位時才使用初始分組，無需變更 D1 表格。
- 首頁封面與雙語小字：`content/hero.ts`；主標固定為 PORTFOLIO。
- 首頁介紹：`content/intro.ts`；繁中內容：`content/localized-copy.ts`。
- 中英切換：`components/LocaleProvider.tsx`；作品翻譯：`content/project-translations.ts`。
- 首頁互動 3D 原始碼：`hero-scene/`；嵌入式產物：`public/hero/`。
- 頁尾文字：`content/footer.ts`。
- 網站標題：`content/site.ts`。
- 初始 demo：`content/projects/`，只在第一次建立資料庫時匯入。
- 詳情頁：`app/works/[slug]/page.tsx`。
- 首頁動畫：`components/ScrollVideoPrototype.tsx`。
- 首頁直接顯示互動 3D 作品集封面，不再播放進站開場動畫。原開場元件與素材保留於 `components/Opening/` 和 `public/opening/`，未掛載於首頁。
- 後台畫面：`app/admin/`；接口：`app/api/admin/`。
- 資料庫／驗證：`lib/`；資料儲存在 Cloudflare D1，作品素材使用 R2。

```sh
npm test
npm run typecheck
npm run build:vinext
npm run deploy
```

## 自動部署

`.github/workflows/deploy.yml` 會在 `main` 分支收到新 commit 時執行測試、型別檢查並部署到 Cloudflare Workers。部署後會從 https://0zjcv.pages.dev 核對本次 commit 的 SHA、首頁和後台登入頁。流程沿用現有 D1 和 R2，不會匯入本機資料或重設後台。

GitHub 倉庫需設定一個 Actions secret：

- `CLOUDFLARE_API_TOKEN`：只授予此帳號 Workers Scripts 編輯、D1 讀取及 Account Settings 讀取權限的 Cloudflare API Token。

設定位置：GitHub 倉庫的 **Settings → Secrets and variables → Actions → New repository secret**。設定完成後，推送 `main` 或在 **Actions → Deploy to Cloudflare Workers → Run workflow** 即可部署。

`out/` 是先前的靜態快照；目前版本需透過 vinext／Cloudflare Workers 執行，請勿使用 Live Server 或直接開啟 HTML。

## 重建首頁 3D

`hero-scene` 包含 P1/P2/P3 模型、材質、互動、性能調整與文字穿插的完整原始碼。需要 Node.js 22.12 以上，使用鎖定的依賴重建：

```sh
npm --prefix hero-scene ci
npm --prefix hero-scene test
npm --prefix hero-scene run build:embed
npm run build:vinext
```

`build:embed` 會更新 `public/hero/`。將原始碼與產物一併提交，再依原本流程部署網站。獨立調整模型可用 `npm --prefix hero-scene run dev`；網站嵌入模式使用 `cover` 參數啟用標題與小物件的分層，P1 的球體保留原本後方位置。

### 作品集短網址

正式入口 https://0zjcv.pages.dev 透過 Pages 的 PORTFOLIO 服務綁定連到 cv01-portfolio。一般網站更新照常部署 Worker 即可。只有入口本身改動時才需要在 deploy/portfolio-pages 目錄執行 `../../node_modules/.bin/wrangler pages deploy site --project-name 0zjcv --branch main`。
