# Vận hành và công thức làm việc

## Môi trường

Node ≥ 22.9. `npm ci`. Biến môi trường đọc từ `.env.local` khi chạy `dev`/`start` (xem `.env.example`):

`MARKET_API_KEY`, `PORT`, `MARKET_CACHE_DIR`, `FINFO_CACHE_DIR`, `ATTENTION_NEWS_CACHE_DIR`, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Không ghi giá trị vào repo.

## Lệnh

| Lệnh | Việc |
| --- | --- |
| `npm run dev -- --port 8081` | Dev |
| `npm test` | Unit test |
| `npx tsx --test tests/<file>.test.ts` | Một file test |
| `npm run build` | Kiểm kiểu và build |
| `npm run check:size` | Trần bundle |
| `npm run test:ui` | Playwright (cần build trước, `npx playwright install chromium`) |
| `npm start -- --port 8081` | Production local |
| `npm run audit:*`, `npm run study:*`, `npm run stress:*` | Audit, nghiên cứu (xem `package.json`) |

## CI và triển khai

`.github/workflows/quality.yml`: test, decision parity, build, check:size, Playwright, đóng gói. Vercel: `vercel.json`, output `dist`, hàm `api/*.mjs`.

## Phiên bản

`package.json` giữ `version` và mảng `changelog` (mới nhất ở đầu). `docs/RELEASE-v*.md` là ghi chú phát hành.

## Công thức

**Thêm rule SMART:** `smart-filters.ts` (id, điều kiện) → `strategy-lab/rules.ts` → `signal-events/quality.ts` (bảng đăng ký đủ mọi rule) → nếu vào Family Lab thì `overview/families.ts` và tăng `METHOD` → test.

**Thêm cổng mua:** `execution.ts` hoặc `focus.ts`, trả `BuyGate` có `id` và `detail` tiếng Việt; chạy parity; xét `POLICY_VERSION`; xin chủ dự án duyệt.

**Thêm Setting:** `model.ts` (kiểu, mặc định) → `settings-validation.ts` → `SettingsModal.tsx` → xét `desk/settings-key.ts`.

**Thêm khối Tổng quan:** logic thuần ở file `.ts` riêng (test được), component nạp `lazy()`, kiểm `check:size`, ghi rõ ngày dữ liệu và trạng thái thiếu.

**Thêm sổ lưu:** dùng `appendRecords`; id ổn định theo mã + phiên; không ghi đè.

**Sửa lỗi dữ liệu:** tái hiện bằng test trong `tests/`; không nội suy, không kéo giá.

## Phong cách

UI và thông báo tiếng Việt. Giá hiện nghìn đồng, 2 chữ số, qua `price()` trong `model.ts` (`quant/format.ts` app không chạy tới). Logic là hàm thuần tách khỏi React. Code cũ có nhiều dòng rất dài; giữ phong cách của file đang sửa, không reformat hàng loạt.
