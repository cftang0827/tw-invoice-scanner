# Taiwan Invoice Scanner

本機使用的台灣電子發票 QRCode 掃描工具。這版是純前端 Web App，使用 Vue + Vite + `html5-qrcode` 開啟瀏覽器相機掃描 QRCode，掃描結果儲存在瀏覽器 `localStorage`，不需要 backend、MongoDB、登入或財政部 API。

## 專案結構

```text
.
├── frontend
└── README.md
```

## 啟動

```bash
cd frontend
npm install
npm run dev
```

預設網址：

```text
http://localhost:5173
```

頁面：

- `/scan`：掃描頁
- `/dashboard`：已掃描發票列表

## 資料儲存

資料存在目前瀏覽器的 `localStorage`：

```text
taiwan-invoice-scanner:invoices
```

因此資料只會留在同一個瀏覽器/裝置中。清除瀏覽器資料或換裝置後，資料不會同步。

每張發票會存成一筆資料，一筆資料可包含：

- `rawText`: 左/右 QRCode 合併內容
- `leftRawText`: 左方 QRCode 原始文字
- `rightRawText`: 右方 QRCode 原始文字
- `invoiceNo`: 發票號碼，例如 `AB12345678`
- `qrSide`: `left` / `right` / `both` / `unknown`
- `notes`: 備註
- `createdAt`: 掃描時間

## QRCode 解析

目前只做最小解析：

- 從 raw QRCode text 前 10 碼嘗試抓發票號碼
- 左方 QRCode 通常可解析出發票號碼
- 右方 QRCode 通常以 `**` 開頭，主要是商品明細延伸資料
- 發票號碼格式必須符合 `^[A-Z]{2}[0-9]{8}$`
- 不解析金額、日期、隨機碼或財政部 API

如果解析不到發票號碼，仍可儲存 raw text。

## 手機相機測試

瀏覽器相機通常要求 secure context。電腦上用 `localhost` 測試通常可直接使用相機；如果用手機連電腦 IP，例如 `http://192.168.x.x:5173`，可能會因為不是 HTTPS 而無法開啟相機。

手機測試可使用 ngrok：

```bash
cd frontend
npm run dev
```

另一個 terminal：

```bash
ngrok http 5173
```

ngrok 會提供 HTTPS URL，例如：

```text
https://xxxx.ngrok-free.app
```

用手機開啟該 HTTPS URL 後進入 `/scan` 測試。
