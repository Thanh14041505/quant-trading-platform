# Quyết định mua T+

Đọc file này trước khi đụng bất cứ thứ gì liên quan tín hiệu. Liên quan: [cấu hình](cau-hinh.md) · [thuật ngữ](thuat-ngu.md)

## Đường đi của một mã

```
feed + VNINDEX + settings
 1. prepareAnalysis (model.ts)      cổng dữ liệu, thanh khoản
 2. buildPlaybooks (execution.ts)   các setup và ticket
 3. decide() từng playbook          → selectPlaybook chọn 1
 4. Analysis                        ← "quyết định thô" (rawStatus)
 5. admissionGate (recommend/engine) lọc trước khi xét
 6. buildFocusReport (focus.ts)     cổng ưu tiên + trạng thái thị trường
 7. structureConfluence             đường thứ hai qua mẫu hình
 8. exposure (nếu alphaExposure)    co cỡ lệnh
 9. DecisionRecord (decision/record) ← "quyết định cuối" (finalStatus)
```

UI phải hiển thị **quyết định cuối** (`scannerDecision`), không phải quyết định thô.

## Cổng dữ liệu (`prepareAnalysis`)

Chặn mua (`BLOCKED`) khi: thiếu lịch sử (< 250 nến), giá < `minPrice`, GTGD20 < `minValue`, KL trung bình 20 phiên < `minVol`, dữ liệu cũ hơn VNINDEX hoặc quá 3 ngày, tải trước 16:00, hoặc trạng thái VNINDEX `UNKNOWN` (cần hơn 200 phiên).

## Bộ máy chiến thuật

| Lớp | File | Vai trò |
| --- | --- | --- |
| S1–S6 (Daily Pulse, Ichimoku 3TF, VSA, Volume Profile, Multi-factor, RSI Divergence) | `quant/strategies/`, `quant/consensus.ts` | Bỏ phiếu đồng thuận, hiển thị |
| S8 Grok Tape, S9 SMC | như trên | Đối chứng, **không** bỏ phiếu |
| SMART rule | `smart-filters.ts`, `strategy-lab/rules.ts` | Bộ lọc và rule kiểm định được |
| Playbook | `execution.ts` | Thứ duy nhất tạo ticket mua |

Playbook: `BREAKOUT`, `TREND_CONTINUATION` (CONT-1), `PULLBACK`, `RELIEF` (nhịp hồi trong xu hướng giảm), `REVERSAL`, `DG_RETEST` (Dao Găm), `MA_BB`, `MA_RETEST`, `ICHI_RETEST`, `RULE_TRIGGER:*`.

`strategy-profile.ts`: người dùng chọn họ chủ đạo (`strategyLeads`, mặc định `all`). Họ khác chỉ tham khảo; một rule thuộc nhiều họ chỉ đếm một lần.

## Trạng thái của `decide()`

Theo thứ tự xét:

| Mã | Nghĩa |
| --- | --- |
| `WAIT_SETUP` | Chưa có cấu trúc đủ rõ |
| `BLOCKED` | Có veto/blocker, hoặc giá đã dưới SL |
| `EXTENDED` | Chạy quá vùng vào hoặc đã tới TP1: bỏ ticket cũ |
| `COUNTERTREND_OFF` | Cơ hội ngược xu hướng nhưng chưa bật |
| `NO_PLAN` | Không đủ vùng vào, SL, cản hợp lệ; hoặc ngân sách dưới 1 lô |
| `LOW_REWARD` / `LOW_RR` | Cản quá gần / R:R sau phí không đạt |
| `WAIT_BREAKOUT` / `WAIT_CONFIRMATION` / `WAIT_PRICE` | Chờ vượt / chờ xác nhận / chờ giá về vùng |
| `PROBE` | Thăm dò, 50% ngân sách rủi ro (`EARLY_SUPPORT` hoặc `COUNTERTREND`) |
| `BUY_NOW` | Đủ điều kiện |

## Ticket và định giá

- `Ticket`: vùng `low–high`, `entry`, `sl`, `tp1`, `tp2`, R:R các loại, `maxBuyPrice`, `shares` (lô 100).
- `planMode` mặc định `BALANCED`: ticket được định giá lại theo **hồ sơ từng loại kế hoạch** (`entry-pricing.ts`, `PRICE-2`), nên `minRR` trong Settings chủ yếu có tác dụng ở chế độ `CLASSIC`.

| Hồ sơ | R:R | Lãi ròng tối thiểu | Lỗ tối đa | SL tối đa (ATR) |
| --- | --- | --- | --- | --- |
| BREAKOUT | 1,8 | 5% | 7% | 2,5 |
| PULLBACK | 1,5 | 4% | 6% | 2 |
| SWING | 2 | 7% | 10% | 3 |
| PROBE | 1,5 | 3% | 6% | 2 |
| FAST | 1,3 | 3% | 4% | 1,5 |
| BASE | 1,5 | 5% | 10% | 3 |
| HOLD | 2 | 10% | 15% | không giới hạn |

- Cỡ lệnh (`risk-sizing.ts`): lấy số nhỏ hơn giữa ngân sách rủi ro và trần tỷ trọng, làm tròn xuống lô 100.
- Bước giá, trần sàn theo sàn: `quant/fills.ts`, `quant/venue-history.ts`.

## Admission

`row.status = OK`, giá > 0, ≥ 60 nến, GTGD20 ≥ 3 tỷ, có VNINDEX, cùng phiên. Live: nến đã chốt, có khối lượng, không phải dữ liệu demo.

## Focus (`focus.ts`)

Thang 100 điểm (khi để mọi họ chủ đạo): MA9/MA20 (20), nền BB / retest DG–SMC (25), CMF (15), phân kỳ (10), sẵn sàng thực thi (20), RS20 (10). Khi chọn họ chủ đạo riêng thì dùng bộ điểm khác.

Loại khỏi danh sách (`NO_NEW`) khi: dữ liệu không hợp lệ; GTGD20 < 5 tỷ; hai phiên đóng dưới MA9; phân kỳ âm kèm CMF âm hoặc mất MA9; DG ngày gãy; giá chạy quá vùng; điểm < 60, độ phủ < 80 hoặc điểm nền < 15.

`READY` cần: `BUY_NOW`, thị trường không yếu, và ticket "khớp được" (trong vùng, TP1 > giá, ≥ 100 cp, R:R đủ, trigger đạt, không blocker). `PROBE` cần thăm dò sớm hoặc `allowCountertrend`.

| `detectRegime` | Hệ quả |
| --- | --- |
| `STRONG_BULL`, `BULL`, `SIDEWAYS` | Bình thường |
| `BEAR` | Không READY; không thăm dò sớm; chỉ PROBE ngược xu hướng nếu đã bật |
| `STRONG_BEAR` | Đóng mua mới. Ngoại lệ thử nghiệm: `alphaExposure` + `allowCountertrend` cho mã dẫn dắt yếu tố riêng |

Focus cũng trả `held` (`REDUCE`, `PROTECT`, `HOLD`, `REVIEW`) cho mã đang giữ.

## Đường cấu trúc (`recommend/structure-confluence.ts`)

Mẫu hình/hộp/kênh ngày **kèm** phân kỳ dương hoặc vùng FVG/OB tăng. Trạng thái `READY`, `WAIT_PRICE`, `WAIT_CONFIRMATION`, `WATCH`, `BLOCKED`, `EXTENDED`. Nếu Focus là `WAIT` mà cấu trúc `READY` thì quyết định cuối là `READY` với `source = STRUCTURE`. Nó kế thừa cổng `data`, `liquidity`, `veto`, `policy` của Focus và bị chặn ở BEAR.

## Quyết định cuối

`FinalStatus`: `READY`, `PROBE`, `WAIT`, `BLOCKED`, `UNKNOWN`. Nhóm cơ hội (`classifyOpportunity`): `READY`, `PROBE`, `PRICE`, `TRIGGER`, `POLICY`, `ECONOMICS`, `MULTIPLE`, `NO_PLAN`, `DATA`. Mỗi cổng được ghi theo giai đoạn (`decision/trace.ts`) để trả lời "vì sao chưa mua".

`POLICY_VERSION = 'TPLUS-1.130'` (`decision/snapshot.ts`): đổi luật quyết định thì xét tăng.

## Cờ thử nghiệm `alpha*`

Tất cả mặc định **tắt**: `alphaExitMa9`, `alphaDivUnified`, `alphaExposure`, `alphaTurn`, `alphaHold`, `alphaGap`, `alphaBlueSky`, `alphaRunner`, `alphaSector`, `alphaFlow`, `alphaRank`, `alphaTrend`. Code ở `alpha/` và rải trong engine. Không bật mặc định khi chưa có đối chứng.

## Kiểm khi sửa

`npm test` và `npm run audit:decision-parity -- --verify` (phát hiện quyết định thay đổi ngoài ý muốn). `decision/research-policy.ts` và `policy-study.ts` dùng để thử phương án mà không đổi luật live.
