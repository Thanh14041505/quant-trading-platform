# Giao diện: màn nào dựng từ file nào

Ưu tiên giao diện desktop dễ tra cứu từ cả rổ đến một mã, giữ điều kiện lọc khi xem bằng chứng. Xem [nhu cầu người dùng](nhu-cau.md) và [đối chiếu cơ hội trong pha giảm](doi-chieu-co-hoi.md).

Liên quan: [workspace](workspace.md) · [kiến trúc](kien-truc.md) · [bản đồ file](ban-do-file.md)

Cây lập tự động từ các lệnh `import` (cả nạp lười), chỉ gồm file `.tsx`/`.jsx`, sâu tối đa 3 tầng. Có import **không** đồng nghĩa luôn hiển thị: nhiều khối chỉ hiện theo tab hoặc điều kiện. `↑` là file đã liệt kê phía trên trong cùng cây.

## Khung chung trên desktop

Từ 01/01/2027, App nạp `CycleDesk.jsx` cho Tổng quan và Khuyến nghị tổng hợp khi đã phân tích xong. **Chu kỳ và kế hoạch giữ** có hai nút mở đối chiếu và so cách bán. Từ bảng ngành và mã, sự kiện `ql-cycle` mở bảng đổi pha theo pha và kỳ đang chọn (tối thiểu 60 phiên). [Hướng dẫn và giới hạn](nganh-theo-pha.md).

- `workspace/DesktopFrame.tsx` dùng chung danh sách trang cho thanh bên, đường dẫn và hộp tìm kiếm. `App.tsx` vẫn quản lý hash, màn hình đang mở, dữ liệu, bản lưu và đường về từ biểu đồ. Giữ nguyên `WorkspaceSlot` để bộ lọc và tác vụ nền tồn tại khi đổi trang.
- Nút kính lúp hoặc **Ctrl K** (macOS dùng **⌘ K**) mở `workspace/Jump.tsx` theo nhu cầu. Tìm không dấu theo trang, mã đã phân tích có feed khớp, hoặc tiêu đề h2/h3 đang hiển thị lúc mở. Nút Mục lục trang mở thẳng nhóm tiêu đề. Gõ thêm khi có hơn 80 kết quả. Dùng ↑ ↓, Enter, Esc. Đóng hộp trước khi điều hướng. Không quét lại, không tạo lệnh.
- Nút thu gọn bên trái và nút bảng gọn cạnh cài đặt lưu riêng `tplus.ui.rail`, `tplus.ui.dense` qua ui-state. Không đổi cấu hình phân tích. Màu nhấn xanh ngọc cho phiên và danh mục, xanh lam cho thị trường, tím cho nghiên cứu. Chỉ số lãi/lỗ giữ màu riêng. Chỉnh lớp chung ở `workspace/desktop.css`, CSS hộp tìm ở `workspace/jump.css`.
- Trong Tổng quan, kiểm tra nguồn và ngày trên dải tóm tắt. Biểu đồ nhỏ dùng 20 giá đóng VNINDEX khi đủ mẫu. Xu hướng chỉ số lấy từ overviewMarket, có thể khác pha theo độ rộng ở Family Lab. Số tăng, đứng và giảm lấy trên mã khớp phiên. Tỷ lệ trên MA50 chia cho số mã có lịch hợp lệ. Không dùng dải này để mở quyền mua.
- Bấm **Dữ liệu & bản lưu** để xem tiến độ chi tiết, thử lại phần thiếu hoặc khôi phục snapshot. Trong Cài đặt, nhảy tới một trong 7 nhóm ngay phía trên biểu mẫu. Đổi thứ tự nhóm cần đổi cả điều hướng.
- Kiểm thử desktop trong `e2e/overview.spec.ts`. Dùng Demo, 8 mã, tắt mạng, kiểm tra thu gọn, tải lại, tìm không dấu, chuyển trang, nhảy tiêu đề, mở mã và quay lại. Kiểm tra cả 10 workspace ở 1280, 1366 và 1440 px.

## Tổng quan

Gốc: `overview/Overview.tsx`

- `decision/DailyConclusion.tsx`: kết luận cuối ngày
  - `decision/CloseFunnel.tsx`: UI phễu
  - `decision/Compact.tsx`: thành phần gọn
  - `decision/FlowSection.tsx`: khối dòng tiền
    - `decision/Compact.tsx` ↑
    - `institutional/ParticipantMatrix.jsx`: ma trận
  - `decision/HoldSection.tsx`: khối Hold
    - `decision/Compact.tsx` ↑
  - `decision/SessionAudit.tsx`: soát phiên
    - `decision/Compact.tsx` ↑
  - `decision/UnlockSection.tsx`: mở khóa thị trường
    - `decision/Compact.tsx` ↑
  - `journal/JournalPanel.tsx`: UI sổ
    - `journal/BackupPanel.tsx`: sao lưu
  - `overview/DividendBadge.tsx`: nhãn cổ tức
  - `overview/SizingHint.tsx`: UI cỡ lệnh
- `overview/DailyDashboard.tsx`: điều khiển và kế hoạch ngày
  - `decision/DecisionRunPanel.tsx`: xem và xuất revision
    - `decision/Compact.tsx` ↑
    - `validation/EvidenceLink.tsx`: UI liên kết
  - `decision/HorizonPanel.tsx`: khối kỳ hạn
    - `decision/Compact.tsx` ↑
  - `overview/DailyForward.tsx`: Forward theo revision
    - `validation/EvidenceLink.tsx` ↑
  - `overview/DailySources.tsx`: nguồn dữ liệu trong ngày
  - `portfolio/AllocationPanel.tsx`: UI phân bổ
  - `workspace/WorkspaceSlot.tsx`: khung màn hình
- `overview/FamilyExplorer.tsx`: duyệt rule
  - `overview/FamilyDetail.tsx`: bảng rule, mã
- `overview/FamilyLab.tsx`: UI Family Lab
  - `overview/FamilyDetail.tsx` ↑
  - `overview/FamilyExplorer.tsx` ↑
  - `overview/TodayPicks.tsx`: UI mã hôm nay
    - `overview/FamilyDetail.tsx` ↑
- `overview/HorizonBoard.tsx`: UI toàn cảnh
  - `overview/Baskets.tsx`: ba rổ mục tiêu
    - `decision/Compact.tsx` ↑
    - `overview/IncomeBasket.tsx`: rổ cổ tức
    - `overview/StockCard.tsx`: thẻ mã
  - `overview/SectorHeatmap.tsx`: heatmap ngành
  - `overview/StockCard.tsx` ↑
- `overview/Ideas.tsx`: ý tưởng hôm nay
  - `overview/Pins.tsx`: ghim điều kiện
  - `overview/SessionChanges.tsx`: thay đổi phiên
  - `research/Portfolio.jsx`: UI danh mục
    - `research/HoldingsToday.tsx`: bảng việc cần làm
    - `research/PositionGuide.tsx`: mốc SL/TP từng mã
    - `research/ui.jsx`: thành phần chung
- `overview/IndexChart.tsx`: biểu đồ chỉ số
- `overview/Insights.tsx`: khối nghiên cứu
  - `institutional/ParticipantSummary.tsx`: tóm tắt nhóm
  - `overview/FlowPressure.tsx`: áp lực dòng tiền
  - `overview/Heat.tsx`: bản đồ nhiệt
    - `overview/IndexChart.tsx` ↑
    - `overview/LiquidityFilter.tsx`: lọc thanh khoản
  - `overview/Hold.tsx`: khối Hold
  - `overview/IndexChart.tsx` ↑
  - `overview/SessionHighlights.tsx`: UI nổi bật
    - `overview/IndexChart.tsx` ↑
- `overview/LiquidityFilter.tsx` ↑
- `overview/MarketRead.tsx`: đọc thị trường
  - `desk/HealthRead.tsx`: UI đọc sức khỏe
    - `desk/CycleHistory.tsx`: UI
  - `overview/LiquidityFilter.tsx` ↑
  - `overview/SentimentCard.tsx`: thẻ tâm lý
  - `research/FlowPanel.jsx`: UI dòng tiền
    - `research/ui.jsx` ↑
  - `research/Research.jsx`: màn nghiên cứu
    - `overview/LiquidityFilter.tsx` ↑
    - `research/Capital.jsx`: UI
    - `research/Radar.jsx`: UI
    - `research/Rotation.jsx`: UI
    - `research/ui.jsx` ↑
  - `research/Rotation.jsx` ↑
- `overview/PositionAlerts.tsx`: cảnh báo vị thế
  - `research/HoldingsToday.tsx` ↑
- `overview/RegimeLab.tsx`: UI backtest trạng thái
- `overview/ScanStrip.tsx`: dải trạng thái quét
- `overview/SessionDigest.tsx`: UI tóm tắt
- `overview/ShortlistReplay.tsx`: UI kiểm chứng
- `workspace/WorkspaceSlot.tsx` ↑

## Khuyến nghị tổng hợp

Gốc: `recommend/Recommend.tsx`

- `DivergenceMonitor.tsx`: theo dõi phân kỳ
- `decision/Compact.tsx`: thành phần gọn
- `decision/DecisionRunPanel.tsx`: xem và xuất revision
  - `decision/Compact.tsx` ↑
  - `validation/EvidenceLink.tsx`: UI liên kết
- `decision/HorizonPanel.tsx`: khối kỳ hạn
  - `decision/Compact.tsx` ↑
- `decision/PolicyExperimentPanel.tsx`: thử chính sách
  - `decision/PolicySeriesPanel.tsx`: chuỗi chính sách
- `hold/DividendBoard.jsx`: bảng cổ tức
  - `research/CashBoard.jsx`: bảng tiền mặt
    - `research/ui.jsx`: thành phần chung
  - `research/Income.jsx`: UI
    - `research/ui.jsx` ↑
- `hold/PositionBoard.jsx`: vị thế
  - `recommend/Browse.tsx`: phân trang
    - `decision/Compact.tsx` ↑
- `institutional/ParticipantSummary.tsx`: tóm tắt nhóm
- `overview/CandidateConditions.tsx`: UI điều kiện
- `overview/DividendBadge.tsx`: nhãn cổ tức
- `recommend/Browse.tsx` ↑
- `recommend/BuyAudit.tsx`: UI giải thích
  - `recommend/Browse.tsx` ↑
  - `recommend/InfoKind.tsx`: nhãn loại tin
  - `recommend/SectorWaveRead.tsx`: UI sóng ngành
    - `recommend/Browse.tsx` ↑
  - `validation/EvidenceLink.tsx` ↑
- `recommend/FastPanel.tsx`: UI lọc nhanh
  - `recommend/Browse.tsx` ↑
- `recommend/GoalBoard.tsx`: bảng mục tiêu
  - `decision/Compact.tsx` ↑
  - `validation/EvidenceLink.tsx` ↑
- `recommend/InfoKind.tsx` ↑
- `recommend/OpportunityBoard.tsx`: bảng cơ hội
  - `institutional/ParticipantSummary.tsx` ↑
  - `recommend/InfoKind.tsx` ↑
  - `recommend/PatternBoard.tsx`: bảng mẫu hình
    - `decision/Compact.tsx` ↑
    - `structure/TechnicalEvidence.tsx`: bằng chứng
    - `workspace/EffortReadout.tsx`: UI nỗ lực
  - `recommend/SectorWaveRead.tsx` ↑
  - `recommend/SessionReview.tsx`: rà phiên, vị thế
  - `recommend/StructureSetups.tsx`: UI cấu trúc
    - `ResearchPanel.tsx`: lọc nghiên cứu
    - `recommend/SectorWaveRead.tsx` ↑
    - `structure/TechnicalEvidence.tsx` ↑
  - `workspace/EffortReadout.tsx` ↑
  - `workspace/ScanRelativeEvidence.tsx`: UI
- `recommend/RangeEntryDetails.tsx`: chi tiết vùng vào
  - `recommend/InfoKind.tsx` ↑
- `recommend/RelativeLeaders.tsx`: bảng mã mạnh
  - `recommend/Browse.tsx` ↑
  - `recommend/SectorWaveRead.tsx` ↑
- `recommend/SectorRotationView.tsx`: UI luân chuyển
  - `institutional/ParticipantSummary.tsx` ↑
  - `recommend/Browse.tsx` ↑
  - `recommend/SectorWaveRead.tsx` ↑
- `recommend/SectorWaveRead.tsx` ↑
- `recommend/SessionReview.tsx` ↑
- `recommend/StructureSetups.tsx` ↑
- `recommend/TrendMatrix.tsx`: UI ma trận
  - `decision/Compact.tsx` ↑
- `recommend/WyckoffWatch.tsx`: UI Wyckoff
  - `recommend/Browse.tsx` ↑
- `signal-events/ForwardBook.tsx`: UI và hook Forward
  - `research/Adaptive.jsx`: UI thoát thích ứng
    - `research/ui.jsx` ↑
  - `signal-events/ExitHorizons.tsx`: UI kỳ thoát
  - `signal-events/FilterStudy.tsx`: UI bộ lọc
  - `signal-events/PathPanel.tsx`: UI đường giá
- `workspace/EffortReadout.tsx` ↑

## T+ Scanner

Gốc: `workspace/ScanWorkspace.tsx`

- `desk/ActivityBoard.tsx`: UI
  - `workspace/EffortReadout.tsx`: UI nỗ lực
- `desk/MarketHealthPanel.tsx`: UI
  - `desk/HealthRead.tsx`: UI đọc sức khỏe
    - `desk/CycleHistory.tsx`: UI
  - `research/FlowPanel.jsx`: UI dòng tiền
    - `research/ui.jsx`: thành phần chung
- `desk/RegimeSummary.tsx`: tóm tắt trạng thái
- `signal-events/SignalEventsPanel.tsx`: UI sự kiện
- `workspace/ChangesPanel.tsx`: UI
- `workspace/ConfluenceBoard.tsx`: UI hợp lưu
- `workspace/SavedPlanWorkspace.tsx`: kế hoạch đã lưu
  - `workspace/NextSessionBoard.tsx`: kế hoạch phiên tới
  - `workspace/WorkspaceSlot.tsx`: khung màn hình
- `workspace/SessionBrief.tsx`: UI
- `workspace/TurnBoard.tsx`: UI điểm quay
- `workspace/WorkspaceSlot.tsx` ↑

## Hồ sơ mã

Gốc: `workspace/StockWorkspace.tsx`

- `DivergenceMonitor.tsx`: theo dõi phân kỳ
- `StockDetail.tsx` (màn riêng)
- `workspace/StockProfile.tsx`: hồ sơ chi tiết
  - `recommend/SectorWaveRead.tsx`: UI sóng ngành
    - `recommend/Browse.tsx`: phân trang
- `workspace/StockScreen.tsx`: đối chiếu cổng T+
  - `market-map/StockStudy.tsx`: UI mã
    - `AccumulationPanel.tsx`: panel nền
    - `Chart.tsx`: biểu đồ chính
    - `ResistanceWorkspace.tsx`: màn kháng cự
    - `market-map/ResearchMethods.tsx`: UI phương pháp
    - `market-map/ResearchTicket.tsx`: UI ticket
    - `recommend/SectorWaveRead.tsx` ↑
    - `strategy-lab/VsaContextPanel.tsx`: UI
    - `strategy-lab/WyckoffPhasePanel.tsx`: UI
  - `recommend/DecisionTrace.tsx`: UI vết quyết định
  - `recommend/StructureSetups.tsx`: UI cấu trúc
    - `ResearchPanel.tsx`: lọc nghiên cứu
    - `recommend/SectorWaveRead.tsx` ↑
    - `structure/TechnicalEvidence.tsx`: bằng chứng
  - `workspace/ScanRelativeEvidence.tsx`: UI

## Biểu đồ và chi tiết mã

Gốc: `StockDetail.tsx`

- `Guidance.tsx`: hướng dẫn lệnh, kỹ thuật
  - `PlanRisk.tsx`: rủi ro kế hoạch
- `MethodFitPanel.tsx`: độ hợp phương pháp
  - `MarketContextRead.tsx`: đọc bối cảnh
- `PlanPrice.tsx`: ô giá kế hoạch
- `ResearchPanel.tsx`: lọc nghiên cứu
  - `PlanPrice.tsx` ↑
- `StrengthPanel.tsx`: sức mạnh
- `money-flow/MoneyFlow.tsx` (màn riêng)
- `strategy-lab/QuietBaseDetail.tsx`: UI
- `validation/EvidenceLink.tsx`: UI liên kết
- `workspace/TurnBoard.tsx`: UI điểm quay

## Hộp / Kênh / Mẫu hình

Gốc: `structure/StructurePanel.jsx`

- `structure/FormationOverlay.tsx`: vẽ mẫu hình
- `structure/TechnicalEvidence.tsx`: bằng chứng
- `workspace/EffortReadout.tsx`: UI nỗ lực

## Bàn giao dịch

Gốc: `desk/Desk.tsx`

- `decision/DecisionRunPanel.tsx`: xem và xuất revision
  - `decision/Compact.tsx`: thành phần gọn
  - `validation/EvidenceLink.tsx`: UI liên kết
- `desk/AttentionStudyPanel.tsx`: UI
- `desk/CohortPanel.tsx`: UI
- `desk/DeskSessionPlanReview.tsx`: UI chấm
  - `workspace/ScanRelativeEvidence.tsx`: UI
- `desk/EventCalendar.tsx`: UI lịch
- `portfolio/AllocationPanel.tsx`: UI phân bổ
- `ranking/HistoricalRanking.tsx`: UI
- `replay/Replay.tsx`: UI
  - `market-map/StockStudy.tsx`: UI mã
    - `AccumulationPanel.tsx`: panel nền
    - `Chart.tsx`: biểu đồ chính
    - `ResistanceWorkspace.tsx`: màn kháng cự
    - `market-map/ResearchMethods.tsx`: UI phương pháp
    - `market-map/ResearchTicket.tsx`: UI ticket
    - `recommend/SectorWaveRead.tsx`: UI sóng ngành
    - `strategy-lab/VsaContextPanel.tsx`: UI
    - `strategy-lab/WyckoffPhasePanel.tsx`: UI
  - `replay/PinnedPlan.tsx`: UI ghim
  - `replay/RuleProfile.tsx`: UI
- `workspace/WorkspaceSlot.tsx`: khung màn hình

## Ngoại và tự doanh

Gốc: `institutional/Dashboard.jsx`

- `institutional/ParticipantMatrix.jsx`: ma trận

## Money Flow

Gốc: `money-flow/MoneyFlow.tsx`

- `money-flow/FlowDesk.tsx`: bàn dòng tiền
  - `institutional/ParticipantSummary.tsx`: tóm tắt nhóm
  - `money-flow/IntelligencePanel.tsx`: panel
    - `institutional/ParticipantSummary.tsx` ↑

## T+ Market Map

Gốc: `market-map/MarketMap.jsx`

- `Spark.tsx`: biểu đồ tí hon
- `market-map/FlowTurns.jsx`: UI điểm quay
- `market-map/MarketCarpet.tsx`: UI thảm
  - `recommend/SectorWaveRead.tsx`: UI sóng ngành
    - `recommend/Browse.tsx`: phân trang
- `market-map/PresetRead.jsx`: UI công thức
- `market-map/SectorList.jsx`: UI ngành
  - `Spark.tsx` ↑
- `market-map/TrailLayer.jsx`: vẽ đuôi
- `recommend/SectorWaveRead.tsx` ↑

## Backtest Lab

Gốc: `lab/Workspace.tsx`

- `BacktestLab.tsx`: UI backtest một mã
  - `BacktestRanking.tsx`: bảng hạng backtest
  - `BulkBacktest.tsx`: UI backtest hàng loạt
    - `ExitControls.tsx`: chỉnh cách thoát
  - `ExitControls.tsx` ↑
  - `ExitStudyPanel.tsx`: so cách thoát
  - `lab/Report.tsx`: báo cáo
    - `ExitReview.tsx`: rà thoát
    - `SignalHistory.tsx`: lịch sử tín hiệu
- `portfolio/PortfolioLab.tsx`: UI
  - `ExitControls.tsx` ↑
- `strategy-lab/StrategyLab.tsx`: UI chính
  - `ExitControls.tsx` ↑
  - `lab/Results.tsx`: kết quả
    - `ExitStudyPanel.tsx` ↑
    - `lab/Diagnostics.tsx`: chẩn đoán
    - `lab/Report.tsx` ↑
    - `strategy-lab/ExperimentPanel.tsx`: thử nghiệm
  - `strategy-lab/ProfileLab.tsx`: UI hồ sơ
- `validation/StudyPanel.tsx`: UI
  - `portfolio/ScannerPanel.tsx`: UI tài khoản
  - `research/Adaptive.jsx`: UI thoát thích ứng
    - `research/ui.jsx`: thành phần chung
  - `signal-events/ForwardBook.tsx`: UI và hook Forward
    - `research/Adaptive.jsx` ↑
    - `signal-events/ExitHorizons.tsx`: UI kỳ thoát
    - `signal-events/FilterStudy.tsx`: UI bộ lọc
    - `signal-events/PathPanel.tsx`: UI đường giá
  - `validation/PhaseResults.tsx`: UI
  - `validation/RegimePanel.tsx`: UI
  - `validation/ScannerRegime.tsx`: UI
  - `validation/SetupEvidencePanel.tsx`: UI
  - `validation/SetupStudy.tsx`: UI so setup
  - `validation/WalkPanel.tsx`: UI
- `workspace/WorkspaceSlot.tsx`: khung màn hình

## Fundamental & Hold

Gốc: `hold/HoldWorkspace.jsx`

- `ExitControls.tsx`: chỉnh cách thoát
- `ExitReview.tsx`: rà thoát
- `ExitStudyPanel.tsx`: so cách thoát
- `cycle/CyclePanel.jsx`: UI
- `hold/DividendBoard.jsx`: bảng cổ tức
  - `research/CashBoard.jsx`: bảng tiền mặt
    - `research/ui.jsx`: thành phần chung
  - `research/Income.jsx`: UI
    - `research/ui.jsx` ↑
- `hold/FundamentalCoverage.jsx`: độ phủ
- `hold/HistoryProgress.jsx`: tiến độ
- `hold/Opportunities.jsx`: cơ hội
- `hold/PositionBoard.jsx`: vị thế
  - `recommend/Browse.tsx`: phân trang
    - `decision/Compact.tsx`: thành phần gọn
- `hold/ValuationMap.jsx`: bản đồ định giá
- `hold/useHoldAnalysis.jsx`: hook
- `recommend/SectorWaveRead.tsx`: UI sóng ngành
  - `recommend/Browse.tsx` ↑
- `research/Income.jsx` ↑
- `workspace/WorkspaceSlot.tsx`: khung màn hình

## Khung chung import trong `App.tsx`

`DivergenceMonitor.tsx`, `FocusPanel.tsx`, `PlanPrice.tsx`, `ResearchPanel.tsx`, `SettingsModal.tsx`, `SmartFilters.tsx`, `Spark.tsx`, `market-map/MapResearch.tsx`, `recommend/BuyAudit.tsx`, `workspace/WorkspaceSlot.tsx`.

## CSS

`decision/compact.css`, `decision/daily-conclusion.css`, `desk/desk-session-plan.css`, `desk/desk.css`, `desk/health-read.css`, `divergence-monitor.css`, `focus.css`, `hold/dividends.css`, `hold/hold.css`, `hold/position-board.css`, `institutional/dashboard.css`, `lab/lab.css`, `market-map/map-research.css`, `market-map/map.css`, `market-map/market-carpet.css`, `market-map/research-methods.css`, `market-map/research-ticket.css`, `money-flow/money-flow.css`, `overview/daily.css`, `overview/horizons.css`, `overview/insights.css`, `overview/market-read.css`, `overview/overview.css`, `overview/sector-heatmap.css`, `price-chart.css`, `recommend/buy-audit.css`, `recommend/decision-trace.css`, `recommend/fast.css`, `recommend/goal-board.css`, `recommend/pattern-board.css`, `recommend/recommend-ui.css`, `recommend/recommend.css`, `recommend/relative-leaders.css`, `recommend/sector-rotation.css`, `recommend/sector-wave.css`, `recommend/session-plan.css`, `recommend/workspace.css`, `research/research.css`, `resistance.css`, `scanner-filters.css`, `signal-events/signal-events.css`, `strategy-lab/strategy-lab.css`, `strategy-lab/vsa-context.css`, `strategy-lab/wyckoff-phase.css`, `strength.css`, `structure/structure.css`, `style.css`, `ui-polish.css`, `validation/study.css`, `workspace/next-session.css`, `workspace/research-desktop.css`, `workspace/scanner.css`, `workspace/stock-profile.css`, `workspace/workspace.css`.

## Code app không chạy tới

Không đi tới được từ `src/main.tsx` qua import (test hoặc script có thể vẫn dùng). **Sửa các file này không đổi gì trên giao diện.** Trước khi xóa phải hỏi chủ dự án.

- `decision/daily-conclusion.ts`: ba danh sách cuối ngày (được dùng bởi `tests/ket-luan-cuoi-ngay.test.ts`)
- `decision/hold-conclusion.ts`: danh sách trung dài hạn (được dùng bởi `tests/hold-co-tuc.test.ts`)
- `desk/opportunities.ts`: hàng cơ hội từ quyết định (được dùng bởi `tests/decision-run.test.ts`)
- `quant/format.ts`: định dạng số (không thấy test hay script dùng)
- `recommend/DisclosureEvidence.tsx`: UI công bố (được dùng bởi `tests/corporate-disclosures.test.tsx`)
- `recommend/disclosure-data.ts`: tải công bố (được dùng bởi `tests/corporate-disclosures.test.tsx`)
- `recommend/disclosure-events.ts`: phân loại công bố (được dùng bởi `tests/corporate-disclosures.test.tsx`, `tests/disclosure-events.test.ts`)
- `recommend/sector-participants.ts`: ngoại, tự doanh theo ngành (được dùng bởi `tests/sector-participants.test.ts`)
- `validation/frozen-replay.ts`: đối chứng lô đã khớp (được dùng bởi `scripts/compare-frozen.ts`, `tests/frozen-replay.test.ts`)
- `validation/rank-ablation.ts`: thử bỏ hạng (được dùng bởi `scripts/study-factor-ic.ts`, `tests/setup-evidence.test.ts`)

Kiểm lại bằng cách tìm đường dẫn import của file trong `src/`.
