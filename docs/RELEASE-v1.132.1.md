# Finlens v1.132.1 — Kiểm thử revision trên Chromium

Baseline `8919ee7a5736612d3d484413dd70ed1107ea6c41`. CI trên PR #61 và trên main dừng ở kiểm thử revision Playwright (24/25). Trace và DOM cho thấy Scanner đã phân tích 8/8 mã Demo tại `#scanner-summary`. Audit chỉ xuất hiện khi mở **Bảng Scanner** (`#scanner-list`). Chromium tái hiện cùng lỗi trên bản build baseline. [GitHub Actions](https://github.com/Thanh14041505/quant-trading-platform/actions/runs/50599082785)

Kiểm thử mở Bảng Scanner bằng tab thật, sau đó đối chiếu revision và số vé với Khuyến nghị và Desk. Sau khi tải lại deep link, kiểm thử chạy lại cùng phiên Demo, xác nhận chỉ có một revision với tám quyết định trong IndexedDB và kiểm tra không có sổ Forward. Các thao tác chờ dùng assertion của Playwright. Changelog tăng patch version, một thành phần của định danh revision.

```sh
npm ci
npm test
npm run build
npm run check:size
npx playwright install chromium
npx playwright test e2e/decision-run.spec.ts --project=desktop --repeat-each=3
npm run test:ui
npm run package:release
```

Máy có Chromium tương thích có thể dùng `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` để chỉ định executable. Playwright ghi screenshot và trace khi lỗi.

Hotfix `b086883` qua 1.079/1.079 kiểm thử Node, 25/25 kiểm thử Chromium và 3/3 lần lặp bài revision cục bộ. Production build, bundle (319.715 byte JS và 24.224 byte CSS gzip), parity 72 trường hợp và checksum gói release đều qua. GitHub Actions của commit hotfix thành công. [Run 50600826368](https://github.com/Thanh14041505/quant-trading-platform/actions/runs/50600826368)
