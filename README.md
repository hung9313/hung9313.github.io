# 社宅業務作業入口網

依業務作業動線整理之純前端靜態入口網（Vite + React + TypeScript + Tailwind CSS + shadcn/ui 風格元件），自動透過 GitHub Actions 部署至 GitHub Pages。

## 核心功能

- **三層式資訊架構**：6 個主分頁（Top Tabs）→ 摺疊面板（Accordion）＋桌機左側快速跳轉目錄（TOC）→ 單一項目卡片。
- **三種卡片型態**：
  - `link`：單一或多顆開啟／下載按鈕。
  - `notice`：純公告與作業規則（支援 `pinned: true` 置頂）。
  - `copy`：文案預覽＋一鍵複製到剪貼簿（適用 591 文案、簽約通知格式、300 億罐頭訊息）。
- **兩級防呆提醒**：`noteLevel: "info"`（柔和琥珀提醒）與 `noteLevel: "danger"`（醒目紅框警告）。
- **單一資料源跨頁掛載**：透過 `alsoIn` 讓關鍵表單（如委託書、切結書）同時出現在「業務流程」與「合約下載專區」，改一次連結兩邊同步，全域搜尋自動去重。
- **跨分頁全域即時搜尋＋動態標籤篩選**：支援 `Cmd/Ctrl + K` 聚焦搜尋；標籤篩選器由資料自動生成，增減縣市免改程式。

---

## 日常維護指南（只需修改 `src/data/data.json`）

所有網站標題、公告、連結與文案全部集中在 `src/data/data.json`。

### 1. 修改網址或下架舊表單
- **替換連結**：搜尋 `https://example.com/`，換成實際的 Google Drive / 表單 / 系統網址。
- **下架舊項目**：將該項目的 `"active": true` 改為 `"active": false` 即可隱藏，不需刪除原紀錄。
- **更新日期**：同步修改最上方的 `site.lastUpdated`。

### 2. 三種卡片寫法範例

**① 連結卡片 (`link`)**
```json
{
  "id": "unique-id-1",
  "tabId": "workflow",
  "sectionId": "step-1",
  "order": 1,
  "type": "link",
  "title": "租金評定試算",
  "description": "開發洽談前試算市場租金上限。",
  "tags": ["租評", "試算", "台中"],
  "links": [
    { "label": "開啟試算網頁", "url": "https://...", "variant": "primary" },
    { "label": "下載 Excel", "url": "https://...", "variant": "download" }
  ],
  "note": "只要修改綠色標記儲存格，切勿更動公式欄。",
  "noteLevel": "danger",
  "active": true
}
```
> `variant` 可選：`primary`（深藍主按鈕）、`secondary`（次要灰按鈕）、`download`（綠色下載按鈕）。

**② 純公告／規則卡片 (`notice`)**
```json
{
  "id": "unique-notice-1",
  "tabId": "home",
  "sectionId": "announcements",
  "order": 1,
  "type": "notice",
  "pinned": true,
  "title": "每週三夥伴會議布達",
  "tags": ["公告", "必看"],
  "content": "第一行內容\n第二行內容",
  "note": "紅框防呆提醒（選填）",
  "noteLevel": "danger",
  "active": true
}
```

**③ 一鍵複製文案卡片 (`copy`)**
```json
{
  "id": "unique-copy-1",
  "tabId": "marketing",
  "sectionId": "copywriting-591",
  "order": 2,
  "type": "copy",
  "title": "591 PO 文範本",
  "tags": ["591", "文案"],
  "copyLabel": "複製 591 文案",
  "copyText": "第一行文案\n第二行文案",
  "active": true
}
```

### 3. 跨分頁同時顯示（`alsoIn`）
若某表單要同時出現在另一個分頁，只需加上 `alsoIn`：
```json
"alsoIn": [
  { "tabId": "contracts", "sectionId": "forms-auth", "order": 8 }
]
```

---

## 本機開發與驗證指令

```bash
npm install          # 安裝相依套件
npm run dev          # 啟動本機預覽伺服器
npm run validate:data # 驗證 data.json 格式、id 唯一性與分頁參照
npm test             # 執行單元測試
npm run build        # 驗證資料 + TypeScript 型別檢查 + 打包正式檔
```

## 部署至 GitHub Pages

1. 在 GitHub 建立 Repository，將本專案推送至 `main` 分支。
2. 到 GitHub Repo 的 **Settings → Pages → Build and deployment → Source**，選擇 **GitHub Actions**。
3. 之後每次推送更新（包含直接在 GitHub 網頁版修改 `src/data/data.json` 並 Commit），Actions 會自動驗證資料格式、跑測試並部署上線。
