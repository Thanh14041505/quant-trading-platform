# Bản đồ file

Xác minh lần cuối 02/01/2027 · [Hồi sau bán tháo và 88 quy tắc](hoi-va-88-quy-tac.md). Trong src/edge, recovery.mjs dựng tín hiệu và đối chứng. rule-window.mjs và rule-window.worker.js so cách bán, ghi bản nén. WindowPanels.jsx nối hai bảng vào RoutePanels.jsx. quality-history.mjs dùng dãy ngày và hệ số từ hold/fundamental-batch.mjs.

Xác minh lần cuối 02/01/2027 · [Kỳ thoát và chuyển giữ](ky-thoat-va-chuyen-giu.md). Trong src/edge, exit-paths.mjs phân loại và chọn trước cách thoát, RoutePanels.jsx hiển thị kết quả, quality-history.mjs đối chiếu báo cáo, route-observations.mjs ghi và chấm trên kho cuối phiên. weakPolicies trong opportunities.mjs đo chuyển trạng thái vé. Xem tests/exit-paths.test.ts.

Xác minh lần cuối 01/01/2027 · [Điểm vào cuối phiên](diem-vao-cuoi-phien.md). Trong src/edge, DailyDesk.jsx và daily-desk.css hiển thị ở ba màn hình. daily.worker.js giữ kết quả gần nhất. daily-study.mjs kiểm định kỳ hạn, rủi ro và so giữ dài. daily-board.mjs ghép vé Scanner, giá và cơ bản hiện tại. reversal-model.mjs chia sẻ cách khớp. Kiểm tra tests/daily-entry.test.ts và e2e/overview.spec.ts.

Xác minh lần cuối 01/01/2027 · [Tổng quan → Cơ hội mọi pha](co-hoi-moi-pha.md) đã tách tín hiệu gốc khỏi pha và điểm Focus, có phát lại bốn cách xét vé và mô phỏng tài khoản. Quyền mua thật vẫn theo chính sách Scanner. Đã có [kế hoạch đảo chiều](ke-hoach-dao-chieu.md) với 5 họ, 2 cách khớp và 3 đoạn kiểm tra. Cả hai cách còn âm sau phí. Cần đo rủi ro trước khi hàng về và kiểm chứng trên đợt mới. Xem `src/edge/Opportunities.jsx`, `opportunities.mjs`, `opportunity.worker.js` và `opportunity-study.mjs`. Kế hoạch riêng ở `src/edge/ReversalDesk.jsx`, `reversal-model.mjs`, `reversal-study.mjs` và `reversal.worker.js`.

Mỗi file một dòng ngắn để tìm đúng chỗ. Mô tả được lập từ tên, comment đầu và export; **chưa đọc kỹ từng file**, nên mở file ra xác nhận trước khi dựa vào. `tests/<tên>.test.ts` thường ứng với module cùng tên.

## Khung desktop trong `src/workspace/`

- `DesktopFrame.tsx` dựng thanh bên và thanh công cụ, lưu tùy chọn hiển thị.
- `Jump.tsx` tìm trang, tiêu đề và mã có biểu đồ bằng bàn phím.
- `desktop.css` áp dụng kiểu chung cho các workspace, bảng và Cài đặt.
- `jump.css` nạp theo hộp tìm kiếm. Xem [giao diện](giao-dien.md).

## `src/`

- `AccumulationPanel.tsx`: panel nền
- `App.tsx`: khung app, state chung, điều hướng
- `BacktestLab.tsx`: UI backtest một mã
- `BacktestRanking.tsx`: bảng hạng backtest
- `BulkBacktest.tsx`: UI backtest hàng loạt
- `Chart.tsx`: biểu đồ chính
- `ChartControls.tsx`: điều khiển chart
- `DivergenceMonitor.tsx`: theo dõi phân kỳ
- `ExitControls.tsx`: chỉnh cách thoát
- `ExitReview.tsx`: rà thoát
- `ExitStudyPanel.tsx`: so cách thoát
- `FocusPanel.tsx`: panel Focus
- `Guidance.tsx`: hướng dẫn lệnh, kỹ thuật
- `MarketContextRead.tsx`: đọc bối cảnh
- `MethodFitPanel.tsx`: độ hợp phương pháp
- `PlanPrice.tsx`: ô giá kế hoạch
- `PlanRisk.tsx`: rủi ro kế hoạch
- `ProfileEditor.tsx`: sửa hồ sơ giá
- `ResearchPanel.tsx`: lọc nghiên cứu
- `ResistanceWorkspace.tsx`: màn kháng cự
- `SettingsModal.tsx`: cài đặt
- `SignalHistory.tsx`: lịch sử tín hiệu
- `SmartFilters.tsx`: UI lọc nhanh
- `Spark.tsx`: biểu đồ tí hon
- `StockDetail.tsx`: chi tiết mã
- `StrengthPanel.tsx`: sức mạnh
- `WatchlistCheck.tsx`: soát danh sách
- `accumulation.ts`: nền quanh MA9 vùng discount
- `adaptive-exits.ts`: thoát thích ứng
- `analysis-pipeline.ts`: hàng việc phân tích
- `analysis-pool.ts`: chia việc 2 worker
- `analysis.worker.ts`: worker phân tích
- `backtest-ranking.ts`: xếp hạng so sánh
- `backtest.ts`: mô phỏng Backtest Lab
- `backtest.worker.ts`: worker backtest
- `bulk-backtest.ts`: quét backtest nhiều mã
- `bulk-backtest.worker.ts`: worker quét
- `chart-values.ts`: đo biến động trên chart
- `chart-viewport.ts`: zoom, kéo chart
- `confluence.ts`: hợp lưu bằng chứng
- `continuation.ts`: nhịp tiếp diễn CONT-1
- `data.ts`: tải, khôi phục, lưu feeds
- `demo-session.ts`: bổ sung dữ liệu demo
- `diagnostics.ts`: chẩn đoán phân tích
- `divergence-filter.ts`: lọc phân kỳ
- `effort-result.ts`: nỗ lực và kết quả
- `entry-pricing.ts`: hồ sơ định giá kế hoạch
- `execution.ts`: playbook, ticket, decide()
- `exit-engine.ts`: kế hoạch thoát
- `exit-study.ts`: so cách thoát
- `exit-study.worker.ts`: worker so cách thoát
- `focus.ts`: Focus: cổng ưu tiên và đánh giá mã giữ
- `liquidity.ts`: GTGD20 và sàn thanh khoản
- `main.tsx`: điểm vào
- `market-context.ts`: bối cảnh xu hướng D/W
- `market-feed.ts`: đọc feed, dự phòng server cũ
- `method-fit.ts`: xếp setup theo độ hợp
- `model.ts`: Settings, Feed, Analysis, analyze()
- `position-policy.ts`: chốt từng phần, nâng SL
- `price-volume.ts`: đọc giá và khối lượng
- `provider-prices.mjs`: chuẩn hóa giá VNDirect
- `research.ts`: rule chỉ báo và phân kỳ dùng chung
- `resistance.ts`: phản ứng tại vùng giá
- `risk-levels.ts`: ATR ngày, SL theo hỗ trợ
- `risk-sizing.ts`: số cổ phiếu
- `scanner-exit.ts`: thoát xấp xỉ ticket Scanner
- `scanner-methods.ts`: nhóm phương pháp Scanner
- `scanner-sort.ts`: sắp xếp Scanner
- `session-clock.mjs`: mốc 15:00
- `settings-validation.ts`: kiểm cấu hình
- `short-base.ts`: nền ngắn
- `smart-filters.ts`: định nghĩa rule SMART và bộ lọc
- `snapshots.ts`: kho snapshot IndexedDB
- `strategy-profile.ts`: họ chiến thuật chủ đạo
- `strength.ts`: điểm sức mạnh STRENGTH-1
- `technical.ts`: bản đồ kỹ thuật MA/BB/DG
- `trade-structure.ts`: cản và mục tiêu
- `trading-costs.ts`: phí, thuế, trượt giá
- `turns.ts`: điểm quay
- `ui-semantics.ts`: màu và loại thông tin
- `use-analysis.ts`: hook phân tích
- `use-chart-viewport.ts`: hook chart
- `views.ts`: bộ lọc view Scanner

## `src/quant/`

- `candle-patterns.ts`: mẫu nến
- `chart-structure.ts`: đường xu hướng, vùng khối lượng
- `chart-zones.ts`: vùng FVG/OB
- `config.ts`: cấu hình S1–S9 và danh sách mã mặc định
- `consensus.ts`: đồng thuận S1–S6
- `context.ts`: ngữ cảnh một mã
- `dates.ts`: ngày phiên VN
- `demo-data.ts`: giá giả
- `divergence-policy.ts`: hạn và chất lượng phân kỳ
- `divergence.ts`: phân kỳ Composite
- `early-divergence.ts`: phân kỳ sớm
- `engine.ts`: chạy chiến thuật, quét mã
- `fills.ts`: bước giá, trần sàn, khớp
- `format.ts`: định dạng số
- `hnx-transfer.ts`: mã chuyển HNX sang HOSE
- `ichimoku.ts`: Ichimoku D/W/M
- `indicators.ts`: chỉ báo, gộp khung
- `math.ts`: hàm số học
- `pivots.ts`: đỉnh đáy xác nhận
- `regime.ts`: trạng thái VNINDEX
- `relative-volume.ts`: RVOL20
- `risk.ts`: lớp rủi ro ticket
- `smart-money.ts`: VSA, cạn cung, volume profile
- `smc-config.ts`: ngưỡng ZigZag
- `smc.ts`: SMC khung lớn
- `tape.ts`: đọc price action
- `trade-plan.ts`: kế hoạch theo setup
- `types.ts`: kiểu dữ liệu
- `venue-history.ts`: sàn theo ngày
- `watchlist-additions.ts`: rổ bổ sung

## `src/quant/strategies/`

- `contract.ts`: kết quả rỗng chuẩn
- `s1-daily-pulse.ts`: S1 quét ngày
- `s2-ichimoku.ts`: S2 Ichimoku 3 khung
- `s3-vsa.ts`: S3 VSA
- `s4-volume-profile.ts`: S4 volume profile
- `s5-multi-factor.ts`: S5 đa yếu tố
- `s6-divergence.ts`: S6 phân kỳ RSI
- `s8-grok-tape.ts`: S8 tape, không bỏ phiếu
- `s9-smc.ts`: S9 SMC, không bỏ phiếu

## `src/alpha/`

- `chandelier.ts`: trailing stop
- `exposure-config.ts`: tham số tỷ trọng
- `exposure.ts`: thang tỷ trọng thị trường
- `gap-risk.ts`: rủi ro khoảng trống khi chưa bán được
- `manage-params.ts`: tham số sinh từ study:runner
- `manage.ts`: kế hoạch giữ phần còn lại
- `position-limit.ts`: co lệnh theo tỷ trọng
- `reversal.ts`: xác nhận đảo chiều
- `rs-rank.ts`: hạng RS
- `trend-matrix.ts`: ma trận xu hướng D/W/M
- `universe.ts`: xếp hạng RS, ngành, dòng tiền cả rổ

## `src/decision/`

- `CloseFunnel.tsx`: UI phễu
- `Compact.tsx`: thành phần gọn
- `DailyConclusion.tsx`: kết luận cuối ngày
- `DecisionRunPanel.tsx`: xem và xuất revision
- `FlowSection.tsx`: khối dòng tiền
- `FunnelPanel.tsx`: khối phễu
- `HoldSection.tsx`: khối Hold
- `HorizonPanel.tsx`: khối kỳ hạn
- `PolicyExperimentPanel.tsx`: thử chính sách
- `PolicySeriesPanel.tsx`: chuỗi chính sách
- `SessionAudit.tsx`: soát phiên
- `UnlockSection.tsx`: mở khóa thị trường
- `backup.ts`: sao lưu, phục hồi
- `blocker-summary.ts`: gom trở ngại
- `close-funnel.ts`: phễu cuối phiên
- `daily-conclusion.ts`: ba danh sách cuối ngày
- `daily-view.ts`: dữ liệu màn ngày
- `facts.ts`: dữ kiện số
- `flow-conclusion.ts`: ngành nóng, mã được mua ròng
- `funnel.ts`: đo phễu lọc
- `goals.ts`: theo mục tiêu
- `hold-conclusion.ts`: danh sách trung dài hạn
- `horizons.ts`: hồ sơ kỳ hạn
- `market-unlock.ts`: điều kiện mở khóa thị trường
- `policy-series-csv.ts`: xuất CSV
- `policy-series.ts`: so nhiều phiên
- `policy-series.worker.ts`: worker chuỗi
- `policy-study.ts`: so chính sách
- `policy.worker.ts`: worker chính sách
- `record.ts`: bản ghi quyết định cuối
- `research-policy.ts`: phương án thử
- `session-audit.ts`: soát phiên
- `setup-catalog.ts`: danh mục setup
- `snapshot.ts`: định danh revision
- `trace.ts`: vết cổng
- `use-ledger.ts`: hook lưu revision

## `src/recommend/`

- `Browse.tsx`: phân trang
- `BuyAudit.tsx`: UI giải thích
- `DecisionTrace.tsx`: UI vết quyết định
- `DisclosureEvidence.tsx`: UI công bố
- `FastPanel.tsx`: UI lọc nhanh
- `GoalBoard.tsx`: bảng mục tiêu
- `InfoKind.tsx`: nhãn loại tin
- `OpportunityBoard.tsx`: bảng cơ hội
- `PatternBoard.tsx`: bảng mẫu hình
- `RangeEntryDetails.tsx`: chi tiết vùng vào
- `Recommend.tsx`: màn Khuyến nghị
- `RelativeLeaders.tsx`: bảng mã mạnh
- `SectorRotationView.tsx`: UI luân chuyển
- `SectorWaveRead.tsx`: UI sóng ngành
- `SessionReview.tsx`: rà phiên, vị thế
- `StructureSetups.tsx`: UI cấu trúc
- `TrendMatrix.tsx`: UI ma trận
- `WyckoffWatch.tsx`: UI Wyckoff
- `attention-news.ts`: tin và chú ý
- `attention-radar.ts`: radar cầu mới
- `buy-audit.ts`: giải thích lọc mua
- `cash-structure.ts`: sàng cổ tức tiền
- `config.ts`: trọng số, ngưỡng
- `disclosure-data.ts`: tải công bố
- `disclosure-events.ts`: phân loại công bố
- `engine.ts`: dựng quyết định T+ và RecommendReport
- `fast-replay.ts`: chấm T+ nhanh
- `fast-report.ts`: báo cáo lọc nhanh
- `fast.ts`: lọc T+ nhanh
- `fundamentals.mjs`: bằng chứng cơ bản cho Hold
- `hold-data.ts`: thu nhập, thông báo cổ tức
- `hold-stage2.ts`: Hold phá nền tuần
- `income.ts`: kế hoạch thu nhập
- `pattern-history.ts`: mẫu hình D/W/M
- `range-entry.ts`: nhãn vào vùng
- `range-plan.ts`: kế hoạch vùng
- `relative-leaders.ts`: top sức mạnh
- `sector-grade.ts`: hạng ngành
- `sector-participants.ts`: ngoại, tự doanh theo ngành
- `sector-rotation.ts`: luân chuyển ngành
- `sector-spread.ts`: độ lan tỏa ngành
- `session-opportunities.ts`: cơ hội phiên tới
- `session.ts`: lưu phiên, thay đổi
- `short-radar.ts`: radar ngắn
- `structure-confluence.ts`: mua theo cấu trúc
- `use-attention.ts`: hook chú ý, kế hoạch phiên
- `use-report.ts`: hook báo cáo chung
- `wyckoff-watch.ts`: theo dõi Wyckoff

## `src/overview/`

- `Baskets.tsx`: ba rổ mục tiêu
- `CandidateConditions.tsx`: UI điều kiện
- `DailyDashboard.tsx`: điều khiển và kế hoạch ngày
- `DailyForward.tsx`: Forward theo revision
- `DailySources.tsx`: nguồn dữ liệu trong ngày
- `DividendBadge.tsx`: nhãn cổ tức
- `FamilyDetail.tsx`: bảng rule, mã
- `FamilyExplorer.tsx`: duyệt rule
- `FamilyLab.tsx`: UI Family Lab
- `FlowPressure.tsx`: áp lực dòng tiền
- `Heat.tsx`: bản đồ nhiệt
- `Hold.tsx`: khối Hold
- `HorizonBoard.tsx`: UI toàn cảnh
- `Ideas.tsx`: ý tưởng hôm nay
- `IncomeBasket.tsx`: rổ cổ tức
- `IndexChart.tsx`: biểu đồ chỉ số
- `Insights.tsx`: khối nghiên cứu
- `LiquidityFilter.tsx`: lọc thanh khoản
- `MarketRead.tsx`: đọc thị trường
- `Overview.tsx`: màn Tổng quan
- `Pins.tsx`: ghim điều kiện
- `PositionAlerts.tsx`: cảnh báo vị thế
- `RegimeLab.tsx`: UI backtest trạng thái
- `ScanStrip.tsx`: dải trạng thái quét
- `SectorHeatmap.tsx`: heatmap ngành
- `SentimentCard.tsx`: thẻ tâm lý
- `SessionChanges.tsx`: thay đổi phiên
- `SessionDigest.tsx`: UI tóm tắt
- `SessionHighlights.tsx`: UI nổi bật
- `ShortlistReplay.tsx`: UI kiểm chứng
- `SizingHint.tsx`: UI cỡ lệnh
- `StockCard.tsx`: thẻ mã
- `TodayPicks.tsx`: UI mã hôm nay
- `blocker.ts`: lý do chưa mua
- `candidate-plan.ts`: kế hoạch ứng viên
- `close-coverage.ts`: độ phủ nguồn
- `close-job.ts`: phạm vi tải bổ sung
- `daily-report.ts`: độ phủ, xuất CSV
- `events.ts`: mốc sự kiện thị trường
- `evidence.ts`: bằng chứng tổ chức, Hold
- `families-core.ts`: tính một mã, gộp báo cáo
- `families-run.ts`: chia worker
- `families.ts`: 10 họ, 56 rule
- `families.worker.ts`: worker Family Lab
- `family-history.ts`: chuỗi giá và rổ theo ngày
- `family-store.ts`: lưu lượt chạy
- `flow-leaders.ts`: mã dẫn dòng tiền
- `highlights.ts`: sát đỉnh/đáy, chuỗi, co KL
- `horizons.ts`: toàn cảnh đa khung
- `impact.ts`: Amihud, thanh khoản
- `long-basket.ts`: lọc rổ dài hạn
- `market.ts`: dữ liệu thị trường, lọc
- `profile.ts`: gom tín hiệu cho thẻ mã
- `regime-lab.ts`: backtest theo trạng thái
- `regime-store.ts`: giữ kết quả cho thẻ mã
- `regime-validation.ts`: walk-forward, khoảng tin cậy
- `risk.ts`: phiên thoát, cỡ lệnh vị thế
- `rule-detail.ts`: thống kê rule, mã
- `sentiment.ts`: tâm lý thị trường
- `session-digest.ts`: tóm tắt phiên, thay đổi
- `shortlist-replay.ts`: kiểm chứng Nên xem trước
- `signals.ts`: tóm tắt quét
- `sizing-hint.ts`: gợi ý cỡ lệnh
- `today-picks.ts`: mã hợp và đang báo mua
- `treemap.ts`: xếp treemap
- `use-close-job.ts`: lượt cuối phiên

## `src/journal/`

- `BackupPanel.tsx`: sao lưu
- `JournalPanel.tsx`: UI sổ
- `journal.ts`: ghi và chấm sổ tín hiệu
- `observations.ts`: lấy quan sát đầu từ revision

## `src/signal-events/`

- `ExitHorizons.tsx`: UI kỳ thoát
- `FilterStudy.tsx`: UI bộ lọc
- `ForwardBook.tsx`: UI và hook Forward
- `PathPanel.tsx`: UI đường giá
- `SignalEventsPanel.tsx`: UI sự kiện
- `cache.ts`: khóa cache
- `engine.ts`: sự kiện tín hiệu lịch sử
- `exit-horizons.ts`: so kỳ thoát
- `filter-study.ts`: thử bộ lọc
- `forward.ts`: sổ Forward
- `methods.ts`: nhóm phương pháp
- `path.ts`: đường giá, MAE/MFE
- `quality.ts`: đăng ký chất lượng từng rule
- `rank-study.ts`: so thứ hạng
- `types.ts`: kiểu, phiên bản
- `worker.ts`: worker sự kiện

## `src/validation/`

- `EvidenceLink.tsx`: UI liên kết
- `PhaseResults.tsx`: UI
- `RegimePanel.tsx`: UI
- `ScannerRegime.tsx`: UI
- `SetupEvidencePanel.tsx`: UI
- `SetupStudy.tsx`: UI so setup
- `StudyPanel.tsx`: UI
- `WalkPanel.tsx`: UI
- `desktop-policy.ts`: nhánh đối chứng
- `evidence-context.ts`: liên kết bằng chứng
- `frozen-replay.ts`: đối chứng lô đã khớp
- `phase-history.ts`: lịch sử pha
- `rank-ablation.ts`: thử bỏ hạng
- `regime.ts`: rule theo trạng thái
- `scanner-regime.ts`: Scanner theo trạng thái
- `setup-config.ts`: quy ước đóng băng
- `setup-evidence.ts`: bằng chứng setup
- `setup-evidence.worker.ts`: worker
- `statistics.ts`: thống kê, hạng
- `strategy-evidence.ts`: bằng chứng ticket, purged folds
- `study.ts`: chạy lại Scanner lịch sử
- `study.worker.ts`: worker
- `walk-forward.ts`: cuốn chiếu

## `src/strategy-lab/`

- `ExperimentPanel.tsx`: thử nghiệm
- `ProfileLab.tsx`: UI hồ sơ
- `QuietBaseDetail.tsx`: UI
- `StrategyLab.tsx`: UI chính
- `VsaContextPanel.tsx`: UI
- `VsaVolumeGuide.tsx`: chú giải khối lượng
- `WyckoffPhasePanel.tsx`: UI
- `WyckoffPlot.tsx`: vẽ pha
- `backtest.ts`: backtest rule, xếp hạng
- `candle-state.ts`: rule trạng thái nến
- `diagnosis.ts`: vì sao không khớp
- `ichimoku-alpha.ts`: rule Ichimoku
- `indicator-alpha.ts`: rule chỉ báo
- `profile-storage.ts`: lưu hồ sơ
- `profile.worker.ts`: worker
- `profiles.ts`: hồ sơ rule theo mã
- `quiet-base.ts`: nền lặng
- `rising-base.ts`: nền nâng dần
- `rules.ts`: thành viên và thực thi rule SMART
- `technical-states.ts`: rule trạng thái giá
- `trial-diagnostics.ts`: Deflated Sharpe, CSCV
- `vsa-bar.ts`: thống kê nến VSA
- `vsa-bear-risk.ts`: cảnh báo giảm
- `vsa-confluence.ts`: hợp lưu VSA
- `vsa-context.ts`: ngữ cảnh VSA
- `vsa-sequence.ts`: chuỗi VSA
- `vsa-test.ts`: test cung
- `worker.ts`: worker
- `wyckoff-display.ts`: nhãn pha
- `wyckoff-dryup.ts`: cạn cung Wyckoff
- `wyckoff-phase.ts`: pha Wyckoff

## `src/portfolio/`

- `AllocationPanel.tsx`: UI phân bổ
- `PortfolioLab.tsx`: UI
- `ScannerPanel.tsx`: UI tài khoản
- `allocation.ts`: phân bổ vốn cho revision
- `desktop-risk.ts`: cảnh báo sụt vốn
- `engine.ts`: mô phỏng danh mục
- `frozen-entry.ts`: đóng băng điểm vào
- `lot-ledger.ts`: đối soát lô
- `lot-review.ts`: rà lô
- `research-reservations.ts`: giữ chỗ lệnh nghiên cứu
- `scanner-labels.ts`: nhãn mã
- `scanner.ts`: danh mục theo ticket Scanner
- `settlement.ts`: T+ và tiền về
- `sizing-confirmation.ts`: xác nhận cỡ lệnh
- `slot-audit.ts`: soát suất
- `worker.ts`: worker

## `src/desk/`

- `ActivityBoard.tsx`: UI
- `AttentionStudyPanel.tsx`: UI
- `CohortPanel.tsx`: UI
- `CycleHistory.tsx`: UI
- `Desk.tsx`: màn Bàn giao dịch
- `DeskSessionPlanReview.tsx`: UI chấm
- `EventCalendar.tsx`: UI lịch
- `HealthRead.tsx`: UI đọc sức khỏe
- `MarketHealthPanel.tsx`: UI
- `RegimeSummary.tsx`: tóm tắt trạng thái
- `activity.ts`: khối lượng bất thường
- `alerts.ts`: cảnh báo
- `attention-study.ts`: hậu kiểm chú ý
- `cohort.ts`: nhóm đối chứng
- `cycle.ts`: suy pha chu kỳ
- `engine.ts`: nhật ký quan sát, sức khỏe, rủi ro
- `events.ts`: sự kiện
- `forward-window.ts`: cửa sổ chấm
- `market-health.ts`: độ rộng, phá đỉnh
- `next-session.ts`: đối chiếu phiên kế
- `opportunities.ts`: hàng cơ hội từ quyết định
- `session-focus.ts`: chuyển danh sách sang Desk
- `session-plan-cohorts.ts`: so nhóm kế hoạch
- `session-plan-review.ts`: chấm kế hoạch
- `session-plan.ts`: kế hoạch đóng băng
- `settings-key.ts`: khóa cấu hình
- `storage.ts`: kho sổ chỉ thêm
- `useLedger.ts`: hook nhật ký

## `src/institutional/`

- `Dashboard.jsx`: màn chính
- `ParticipantMatrix.jsx`: ma trận
- `ParticipantSummary.tsx`: tóm tắt nhóm
- `client.ts`: đồng bộ và lưu ngoại/tự doanh
- `display.ts`: định dạng hiển thị
- `engine.mjs`: đọc và gộp dòng
- `participant-history.ts`: lịch sử theo lịch phiên
- `study.mjs`: thử giả thuyết dòng tiền

## `src/money-flow/`

- `FlowDesk.tsx`: bàn dòng tiền
- `IntelligencePanel.tsx`: panel
- `MoneyFlow.tsx`: màn chính
- `continuity.ts`: nối bằng chứng cùng phiên
- `engine.ts`: dòng tiền theo OHLCV
- `flow-persistence.ts`: độ bền dòng tiền
- `intelligence.ts`: trạng thái, luân chuyển
- `matched-share.ts`: thị phần khớp lệnh
- `pack.ts`: nến đã đóng D/W
- `range-context.ts`: bao swing
- `range.ts`: biên tích lũy
- `real-flow.ts`: ngoại, tự doanh thật
- `study.ts`: event study
- `study.worker.ts`: worker
- `trade-tape.ts`: đọc khớp lệnh

## `src/market-map/`

- `FlowTurns.jsx`: UI điểm quay
- `MapResearch.tsx`: UI nghiên cứu
- `MarketCarpet.tsx`: UI thảm
- `MarketMap.jsx`: màn chính
- `PresetRead.jsx`: UI công thức
- `ResearchMethods.tsx`: UI phương pháp
- `ResearchTicket.tsx`: UI ticket
- `SectorList.jsx`: UI ngành
- `StockStudy.tsx`: UI mã
- `TrailLayer.jsx`: vẽ đuôi
- `cap-lanes.ts`: làn vốn hóa
- `demo-industry.mjs`: ngành demo
- `direction.mjs`: hướng cung cầu
- `engine.mjs`: góc phần tư, tương quan
- `flow-turns.mjs`: điểm quay
- `group-read.mjs`: đọc thành viên nhóm
- `groups.mjs`: nhóm tương quan
- `map-pipeline.mjs`: hàng việc
- `map.worker.js`: worker
- `market-carpet.ts`: thảm thị trường
- `presets.mjs`: công thức chọn
- `research-filters.mjs`: lọc nghiên cứu
- `turn-journal.mjs`: lưu điểm quay
- `turn-study.mjs`: kiểm điểm quay
- `turn-study.worker.js`: worker
- `viewport.mjs`: zoom

## `src/structure/`

- `FormationOverlay.tsx`: vẽ mẫu hình
- `StructurePanel.jsx`: màn và biểu đồ
- `TechnicalEvidence.tsx`: bằng chứng
- `boxes.mjs`: hộp Darvas
- `engine.mjs`: kênh, mẫu hình, FVG/OB
- `scan.worker.js`: worker
- `technical-context.ts`: bối cảnh kỹ thuật

## `src/hold/`

- `DividendBoard.jsx`: bảng cổ tức
- `FundamentalCoverage.jsx`: độ phủ
- `HistoryProgress.jsx`: tiến độ
- `HoldWorkspace.jsx`: màn chính
- `Opportunities.jsx`: cơ hội
- `PositionBoard.jsx`: vị thế
- `ValuationMap.jsx`: bản đồ định giá
- `analysis-pipeline.mjs`: hàng việc
- `analysis.worker.js`: worker
- `availability.mjs`: độ phủ chỉ tiêu
- `catalog.mjs`: danh mục chỉ tiêu
- `client.mjs`: đồng bộ finfo
- `dividends.mjs`: lịch quyền, cổ tức
- `engine.mjs`: định giá, điểm, trạng thái Hold
- `fundamental-batch.mjs`: đồng bộ tỷ số theo lô
- `history.mjs`: lịch sử P/E, P/B
- `hold-backtest.worker.js`: worker
- `hold-utils.mjs`: tiện ích
- `income-coverage.mjs`: dòng tiền bao phủ cổ tức
- `industry-catalog.mjs`: ngành
- `opportunities.mjs`: định giá theo thời điểm
- `point-in-time.mjs`: quan sát theo thời điểm
- `position-plan.mjs`: giao vùng định giá và kỹ thuật
- `prices.mjs`: đọc lịch sử giá
- `publication.mjs`: ngày công bố
- `rate-limit.mjs`: chờ giới hạn
- `reward-risk.mjs`: R:R cũ
- `sector-evidence.mjs`: luật theo ngành
- `storage.mjs`: kho IndexedDB
- `technical.mjs`: phân tích W/M, kế hoạch
- `useHoldAnalysis.jsx`: hook
- `valuation-batch.mjs`: đồng bộ lịch sử theo lô

## `src/lab/`

- `Diagnostics.tsx`: chẩn đoán
- `Report.tsx`: báo cáo
- `Results.tsx`: kết quả
- `Workspace.tsx`: màn Backtest
- `jobs.ts`: hàng việc và tải giá
- `matrix.ts`: ma trận rule × kỳ
- `matrix.worker.ts`: worker
- `report-utils.ts`: thống kê, CSV
- `store.ts`: lưu lượt

## `src/replay/`

- `PinnedPlan.tsx`: UI ghim
- `Replay.tsx`: UI
- `RuleProfile.tsx`: UI
- `engine.ts`: cắt prefix theo ngày
- `pinned-plan.ts`: ghim kế hoạch
- `rule-profile.ts`: hồ sơ rule
- `worker.ts`: worker

## `src/ranking/`

- `HistoricalRanking.tsx`: UI
- `history.ts`: dựng lại thứ hạng
- `worker.ts`: worker

## `src/research/`

- `Adaptive.jsx`: UI thoát thích ứng
- `Capital.jsx`: UI
- `CashBoard.jsx`: bảng tiền mặt
- `FlowPanel.jsx`: UI dòng tiền
- `HoldingsToday.tsx`: bảng việc cần làm
- `Income.jsx`: UI
- `Portfolio.jsx`: UI danh mục
- `PositionGuide.tsx`: mốc SL/TP từng mã
- `Radar.jsx`: UI
- `Research.jsx`: màn nghiên cứu
- `Rotation.jsx`: UI
- `analog.mjs`: lệnh tương tự
- `capital.mjs`: phân bổ vốn hóa
- `holding-verdict.ts`: hành động cho vị thế
- `holding-warnings.ts`: cảnh báo sớm
- `income.mjs`: dự phóng thu nhập
- `market.mjs`: thống kê thị trường
- `portfolio.mjs`: sổ giao dịch, rủi ro
- `radar.mjs`: kháng cự, cực trị
- `regime.mjs`: độ rộng, chiến thuật
- `rotation.mjs`: vùng luân chuyển
- `ui.jsx`: thành phần chung

## `src/cycle/`

- `CyclePanel.jsx`: UI
- `example.mjs`: dữ liệu dạy
- `monitor.mjs`: theo dõi tape
- `scenarios.mjs`: kịch bản giá trị
- `sector.mjs`: luật ngành chu kỳ (hold dùng)
- `simulation.mjs`: mô phỏng
- `tape-example.mjs`: mẫu tape
- `valuation.mjs`: vùng định giá chu kỳ

## `src/workspace/`

- `ChangesPanel.tsx`: UI
- `ConfluenceBoard.tsx`: UI hợp lưu
- `EffortReadout.tsx`: UI nỗ lực
- `NextSessionBoard.tsx`: kế hoạch phiên tới
- `SavedPlanWorkspace.tsx`: kế hoạch đã lưu
- `ScanRelativeEvidence.tsx`: UI
- `ScanWorkspace.tsx`: bảng Scanner
- `ScannerWidgets.ts`: gói widget
- `SessionBrief.tsx`: UI
- `StockProfile.tsx`: hồ sơ chi tiết
- `StockScreen.tsx`: đối chiếu cổng T+
- `StockWorkspace.tsx`: hồ sơ mã
- `TurnBoard.tsx`: UI điểm quay
- `WorkspaceSlot.tsx`: khung màn hình
- `changes.ts`: thay đổi sau phiên
- `changes.worker.ts`: worker
- `industries.ts`: nhóm ngành
- `market-caps.ts`: vốn hóa
- `matched-activity.ts`: khớp lệnh
- `property-classification.ts`: phân loại bất động sản
- `saved-plan-example.ts`: ví dụ
- `scan-peer-groups.ts`: nhóm cùng ngành
- `scan-relative.ts`: sức mạnh tương đối
- `sector-context.ts`: hook ngành
- `sector-refinements.ts`: tách ngành rộng
- `sector-wave.ts`: sóng ngành
- `session-brief.ts`: tóm tắt phiên
- `ui-state.ts`: hash và trạng thái UI

## `server/`

- `attention-news.mjs`: thu RSS
- `corporate-disclosures.mjs`: thu công bố
- `disclosure-documents.mjs`: trích công bố đã soát
- `finfo.mjs`: proxy cơ bản
- `institutional-rate.mjs`: giãn nhịp CRQuant
- `institutional.mjs`: proxy ngoại, tự doanh
- `local-port.mjs`: đọc cổng
- `local.mjs`: máy chủ local
- `market.mjs`: proxy nến ngày
- `price-cache.mjs`: cache đĩa

## `api/`

Mỗi file re-export một handler: `attention-news.mjs`, `corporate-disclosures.mjs`, `finfo.mjs`, `institutional.mjs`, `market.mjs`.

## `scripts/`

- `audit-*`: đối chiếu hành vi, dữ liệu, giá; chạy lại khi sửa module tương ứng.
- `study-*`, `setup-*`, `run-setup`, `baseline-momentum`, `backtest-recommend-weights`: nghiên cứu.
- `stress-*`, `desktop-benchmark`, `family-benchmark`: đo tải.
- `check-bundle.mjs`: trần bundle. `sync-watchlist.ts`: đồng bộ rổ. `*-node-worker.mjs`: chạy worker trong Node.

## Kế hoạch hành động

- `recommend/use-report.ts` ghép `DecisionRun` với `HorizonRun` qua `decision/action-plan.ts`. Xem [hồ sơ theo phiên](ho-so-theo-phien.md).
- `decision/horizons.ts` giữ căn cứ trên HOLD_VALUE. `hold/calendar-packet.ts` kiểm tra lịch quyền. `hold/fresh.mjs` ghép giá gốc với ngày chỉ tiêu ngành.
- `overview/InvestmentBrief.tsx` tóm tắt đầu trang. `decision/ActionPlan.tsx` hiển thị hai bảng. `decision/InvestmentRead.tsx` dùng chung cho ô tìm mã, thẻ Hold và hồ sơ Scanner.

## P0.1: kết quả theo nguồn

- `journal/picks.ts`: ghi và chấm gợi ý; `journal/market-state.ts`: chụp 3 định nghĩa trạng thái.
- `journal/SourceBoard.tsx`: bảng theo nguồn; `overview/PickRecorder.tsx`: ghi “Nên xem trước” và rổ dài hạn.

## Tín hiệu theo thị trường · desktop
- `src/edge/Radar.jsx` và `radar.css` hiển thị tín hiệu, bộ lọc, kết quả và vé Scanner.
- `src/edge/CycleDesk.jsx`, `cycle.css`, `cycle.worker.js` nối hai màn Tổng quan và Khuyến nghị. `cycle.mjs` đo cách thoát cùng ngày vào sau chuyển pha. `cycle-watch.mjs` đối chiếu bản lưu, `phase-cache.mjs` dùng lại kết quả theo dữ liệu. Xem [cách kiểm tra](nganh-theo-pha.md).
- `src/edge/PhaseBoard.jsx`, `phase.css`, `phase-leaders.mjs` đo [ngành và mã theo 5 pha](nganh-theo-pha.md), độc lập với quy tắc kỹ thuật.
- `src/edge/AdaptivePanel.jsx`, `WalkStudy.jsx`, `adaptive.mjs`, `family-exits.mjs`, `price-style.mjs` và `quality-timing.mjs` kiểm định theo đoạn, chọn quy tắc, cảnh báo suy giảm, đo cách bán và lọc tích sản. Xem [kiểm định](thich-ung.md).
- `src/edge/radar-rules.mjs` mở rộng 80 quy tắc bằng 8 biến thể và tính độ rộng ngành trừ mã.
- `src/edge/radar.mjs`, `radar-view.mjs`, `radar.worker.js` phát lại, chọn trước, xếp nhóm, lưu kết quả. Xem [phương pháp](tin-hieu.md).

## Cơ bản tự động
- `src/capital/AutoResearch.jsx` điều phối cập nhật lô API ở Tổng quan.
- `src/capital/automatic.mjs` tính chỉ tiêu theo ngành và từ báo cáo quý, cấp số cho Radar và ValuePanel. Xem [cách đối chiếu](tu-dong-co-ban.md).
- `src/edge/priorities.mjs`, `RadarStudy.jsx` và `regime-audit.mjs` lọc ưu tiên, nối kết quả chọn trước, kiểm tra cụm và cách bán. Xác minh 31/12/2026.
- `src/edge/Basket.jsx` và `basket.mjs` xếp chéo rổ mã và nhiều phương pháp từ kết quả EdgeLab. Xem [cách dùng](tin-hieu.md).
