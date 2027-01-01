# Quyết định mua T+

Xác minh lần cuối 01/01/2027 · [Tổng quan → Cơ hội mọi pha](co-hoi-moi-pha.md) đã tách tín hiệu gốc khỏi pha và điểm Focus, có phát lại bốn cách xét vé và mô phỏng tài khoản. Quyền mua thật vẫn theo chính sách Scanner. Còn kiểm định ngoài mẫu và kế hoạch vào riêng cho các tín hiệu hồi.

Khi phân tích một mã bị chặn, vẫn phải tìm tín hiệu và các điều kiện khác của mã đó. Xem [nhu cầu người dùng](nhu-cau.md) và [đối chiếu cơ hội trong pha giảm](doi-chieu-co-hoi.md).

Đọc file này trước khi đụng bất cứ thứ gì liên quan tín hiệu mua. Nội dung dựa trên đọc trực tiếp `execution.ts`, `entry-pricing.ts`, `model.ts`, `focus.ts`, `recommend/engine.ts` (phần `prepareSignals`), `recommend/structure-confluence.ts` tại `deb8481`.

Liên quan: [mô hình dữ liệu](mo-hinh-du-lieu.md) · [cấu hình](cau-hinh.md) · [thuật ngữ](thuat-ngu.md)

## Đường đi của một mã

```
feed + VNINDEX + settings
 1. prepareAnalysis   (model.ts)        chỉ báo, cổng dữ liệu
 2. buildPlaybooks    (execution.ts)    dựng setup, ticket, định giá, decide() từng cái
 3. selectPlaybook                      chọn 1 playbook chính
 4. analyze           (model.ts)        Analysis = quyết định THÔ
 5. admissionGate     (recommend/engine.ts)
 6. focusRead         (focus.ts)        cổng ưu tiên + thị trường
 7. structureConfluence + applyStructurePolicy   đường mua thứ hai
 8. applyExposure     (chỉ khi alphaExposure)
 9. DecisionRecord    (decision/record.ts)       quyết định CUỐI
```

UI phải hiển thị quyết định cuối qua `scannerDecision(analysis, record)`. Chưa có record thì hiện chờ và bỏ ticket.

## 1. Cổng dữ liệu (`prepareAnalysis`)

Mỗi mục dưới đây thêm vào `dataBlockers`; có bất kỳ mục nào thì `analysis.decision = 'BLOCKED'`:

| Điều kiện | Gate `id` / `ruleId` |
| --- | --- |
| Lịch sử < 250 nến (`minHistoryRows`) | `data` / `MIN_HISTORY` |
| Giá hoặc lịch sử không hợp lệ | `data` / `INVALID_PRICE_HISTORY` |
| GTGD20 < `minValue` | `liquidity` / `MIN_VALUE20` |
| KL trung bình 20 phiên < `minVol` | `liquidity` / `MIN_VOLUME20` |
| Giá < `minPrice` | `priceFloor` / `MIN_PRICE` |
| Phiên dữ liệu trễ > 3 ngày lịch hoặc cũ hơn VNINDEX; hoặc VNINDEX cũ hơn mã | `data` |
| Mã hoặc VNINDEX tải trước 15:00 (nến chưa chốt) | `data` |
| Không có VNINDEX hoặc `detectRegime` = `UNKNOWN` | `data` |

Lưu ý: chỉ báo tính trên chuỗi `c` (kể cả nến đang chạy); nến chưa chốt bị chặn bằng gate chứ không cắt khỏi chuỗi. `marketContext`, nền, mẫu hình dùng `daily` (đã cắt).

## 2. Đại lượng dùng chung trong `buildPlaybooks`

| Tên | Định nghĩa |
| --- | --- |
| `atr` | ATR14, thiếu thì 2,5% giá |
| `buffer` | max(0,25×ATR, 0,3% giá) |
| `high20`, `low20` | đỉnh, đáy 20 phiên **trước** phiên này |
| `rvol` | KL phiên này / trung bình 20 phiên trước |
| `loc` | vị trí đóng trong biên nến (0 đến 1) |
| `trendUp` / `trendDown` | trên MA50 và MA50 dốc lên / ngược lại |
| `bullBar` | đóng > mở và `loc` ≥ 0,6 |
| `demand` | `rvol` ≥ 1,25 và `bullBar` |
| `supply` | `rvol` ≥ 1,5, `loc` ≤ 0,3, nến đỏ, **và** VSA khác `DISTRIBUTION` |
| `bearishDiv` | phân kỳ âm đã xác nhận, tuổi ≤ 10, kèm CMF < 0 hoặc mất MA9 (`bearishDivergenceVeto`) |
| `selectiveLeader` | `trendUp`, trên MA20, giá > 20 phiên trước, RS20 > 0, RS60 > 0, CMF ≥ 0, không `bearishDiv`, không `supply` |
| `freeze` | regime `STRONG_BEAR` |
| `weakLeader` | (`BEAR`, hoặc `STRONG_BEAR` khi `alphaExposure`) và `allowCountertrend` và `selectiveLeader` |

**Hai bộ chặn:**

- `baseBlock` = `dataBlockers` + đóng băng (`freeze` mà không `weakLeader`) + `supply`.
- `trendBlock` = `baseBlock` + thị trường `BEAR`/`STRONG_BEAR` mà không `weakLeader` + `bearishDiv`.

**Vì sao `supply` loại trừ VSA `DISTRIBUTION`:** quyết định ME6 (`docs/RELEASE-v1.100.md`): nhãn VSA phân phối trên một nến chỉ để cảnh báo, chưa đủ bằng chứng để chặn mua. Các cổng độc lập (cấu trúc, thị trường, thanh khoản, phân kỳ) vẫn chặn. Cùng quy ước ở `structure-confluence.ts` (có test) và `workspace/session-brief.ts`. Không "sửa" chỗ này khi chưa đối chứng.

## 3. Các playbook

Mỗi playbook có: `candidate` (có setup không), `triggerOk` (đã kích hoạt chưa), `evidence` chia `lead` (dẫn dắt), `confirm` (xác nhận), `context` (không ảnh hưởng quyết định), vùng vào, SL, `countertrend`.

| Id | Ứng viên khi | Kích hoạt khi | Vùng vào | SL gốc | Chặn | Ngược xu hướng khi |
| --- | --- | --- | --- | --- | --- | --- |
| `TREND_CONTINUATION` (CONT-1) | Có mốc breakout còn hiệu lực (≤ 8 phiên, chưa thủng SL) | Giá ≥ mốc | theo mốc; không cho đuổi (0%) | theo mốc | `trendBlock` | `BEAR` |
| `BREAKOUT` | (`trendUp` hoặc trên MA200) và (gần `high20` trong −1,5/+2 ATR kèm nén, hoặc giá > `high20`) | đóng > `high20`, `rvol` ≥ 1,3, `loc` ≥ 0,65 | `high20` − 0,3 buffer → `high20` + max(buffer, 0,4 ATR) | thấp hơn đáy vùng và đáy 5 phiên trước | `trendBlock` | `BEAR` |
| `PULLBACK` | `trendUp`, có hỗ trợ (EMA20, Tenkan, Kijun, swing low) cách giá trong −3/+0,5 ATR, và (tăng 5 phiên ≤ 3% hoặc RSI ≤ 65) | `bullBar` và (đóng ≥ hôm trước, hoặc phân kỳ ẩn, hoặc Tenkan cắt lên) | hỗ trợ − buffer → + max(buffer, 0,5 ATR) | dưới hỗ trợ / swing low; `retestStop` nếu định giá mới | `trendBlock` | `BEAR` |
| `RELIEF` | `trendDown` và (phân kỳ dương, spring hoặc `demand`) | vượt đỉnh phản ứng 3 phiên với `bullBar`; `lead` cần ≥ 2/3 dấu hiệu | đỉnh phản ứng − 0,3 buffer → + 0,4 ATR | đáy 8 phiên − buffer | `baseBlock` + phân kỳ âm | luôn |
| `REVERSAL` | phân kỳ dương thường và (vùng discount/gần đáy, hoặc SMC chuyển cấu trúc) | `bullBar`, chuyển cấu trúc hoặc hồi, giá ≥ đáy vùng | mốc SMC/đáy − buffer → + 0,5 ATR | dưới swing low | `baseBlock` + phân kỳ âm | luôn |
| `DG_RETEST` | đường DG65/129 cách giá trong −dung sai/+8%; giá giữ; xu hướng hoặc SMC hoặc phân kỳ ủng hộ | test và đóng lại trên cụm DG, `loc` ≥ 0,5, có dòng tiền/cạn cung | theo cụm (`daggerSupportPlan`) | theo cụm | `baseBlock` + phân kỳ âm | không `trendUp` hoặc `BEAR` |
| `MA_BB` | bám MA9 và BB nén, và (xu hướng hoặc SMC tăng/gần đáy) | giữ MA9, hoặc vượt đỉnh 5 phiên với `rvol` ≥ 1,2 | MA9 × 0,985 → × 1,015 | đáy 6 phiên − buffer | `baseBlock` + phân kỳ âm | không `trendUp` hoặc `BEAR` |
| `MA_RETEST` | MA9 ≥ MA20, MA20 không giảm, test MA9/20 trong ±2% | đóng xanh giữ MA, `loc` ≥ 0,55, CMF ≥ 0 hoặc cạn cung | MA × 0,995 → × 1,015 | dưới đáy 5 phiên và MA | `baseBlock` + phân kỳ âm + `BEAR` chưa bật thăm dò | không `trendUp`, `BEAR` hoặc mất MA9 |
| `ICHI_RETEST` | Tenkan/Kijun D/W/M trong dung sai, vừa được test và giữ | đường không giảm rõ, đóng xanh ≥ hôm trước, `loc` ≥ 0,55, có cầu/cạn cung | đỉnh cụm × 0,995 → + tối đa 1% | dưới cụm và đáy 5 phiên | `baseBlock` + phân kỳ âm | không `trendUp` hoặc `BEAR` |
| `RULE_TRIGGER:<id>` | rule SMART khung ngày có `trigger`, `ready`, `anchor`, `stop` | theo rule | anchor × 0,995 → + max(buffer, min(0,6 ATR, 2,5%)) | SL của rule | `baseBlock` + SL đã vi phạm + phân kỳ âm | `BEAR`, không `trendUp`, rule `DIV*` hoặc hồ sơ `PROBE` |

Ghi chú:
- Rule `BOTTOM_REVERSAL` không tạo playbook. Các rule nghiên cứu, `BASE_*`, `QUIET_*`, `DG_*`, `ICHI_*` chỉ tạo playbook khi người dùng **chọn họ đó làm chủ đạo** (không phải `all`).
- `DG_RETEST` và `ICHI_RETEST` dựng nhiều biến thể rồi giữ một (`selectPlaybook`).
- `countertrend` làm ngân sách rủi ro còn 50% và chỉ ra được `PROBE`.

## 4. Ticket và mục tiêu (`makeLongTicket`)

1. Danh mục cản gồm: mức kỹ thuật D/W/M, mép mây Ichimoku, swing high 250 nến, đỉnh SMC, biên trên range. Khi `planMode` khác `CLASSIC`, mức bị từ chối đủ mạnh trong 40 phiên được nâng thành cản cứng.
2. Cản chính được gom vùng. **TP1 = mép dưới vùng cản chính gần nhất**; TP2 là vùng chính kế tiếp đủ xa. Không có cản thì dùng mục tiêu **dự phóng** (nếu playbook có); không có cả hai thì không có ticket.
3. Vùng vào bị chặn trên ngay dưới TP1; không bao giờ bỏ qua cản gần để R:R đẹp hơn.
4. Trạng thái ticket: `IN_ZONE`, `WAIT_RETEST` (giá trên vùng), `WAIT_BREAKOUT` (dưới vùng), `INVALIDATED` (≤ SL), `TARGET_PASSED` (≥ TP1).

## 5. Định giá sau phí (`priceTicket`, khi `planMode` ≠ `CLASSIC`)

Mỗi playbook thuộc một hồ sơ (`planKind`); ngược xu hướng luôn dùng `PROBE`.

| Hồ sơ | R:R | Lãi ròng tối thiểu | Lỗ tối đa | SL tối đa (ATR) |
| --- | --- | --- | --- | --- |
| BREAKOUT | 1,8 | 5% | 7% | 2,5 |
| PULLBACK | 1,5 | 4% | 6% | 2 |
| SWING | 2 | 7% | 10% | 3 |
| PROBE | 1,5 | 3% | 6% | 2 |
| FAST | 1,3 | 3% | 4% | 1,5 |
| BASE | 1,5 | 5% | 10% | 3 |
| HOLD | 2 | 10% | 15% | không giới hạn |

- R:R yêu cầu = **max(hồ sơ, `minRR` của Settings)** (hồ sơ `PROBE` so với `probeMinRR`). `STRICT` còn nâng tối thiểu R:R 2 và lãi 5% (trừ `FAST`). Tức `minRR` vẫn có tác dụng làm sàn ở mọi chế độ.
- `pricingProfiles` trong Settings ghi đè được từng hồ sơ.

`solveEntry` tính **trần mua** là số nhỏ nhất trong sáu giới hạn; giới hạn nhỏ nhất gọi là `binding`:

| `binding` | Giới hạn |
| --- | --- |
| `RR` | R:R ròng đủ |
| `PROFIT` | lãi ròng tối thiểu |
| `MOVE` | còn cách TP1 ít nhất `minProfitPct` và 1 ATR |
| `LOSS` | lỗ ròng tối đa |
| `ATR` | SL không quá xa theo ATR |
| `ZONE` | mép trên vùng kỹ thuật |
| `PROJECTION` | **TP1 chỉ là dự phóng, chưa có cản thật** |

Vùng mua sau phí là `[đáy kỹ thuật làm tròn, trần]`, rỗng thì `zone = null`. Đặc biệt: ticket không có `tp1Zone` (chỉ mục tiêu dự phóng) và không phải `blueSky` thì `zone = null`, ra `NO_PLAN`. Đây là lý do phổ biến khiến mã vượt đỉnh mới không có lệnh. `alphaBlueSky` (mặc định tắt) mới đặt TP1 theo bội số rủi ro cho trường hợp này.

Số cổ phiếu = min(ngân sách rủi ro / lỗ mỗi cp, trần tỷ trọng / giá mua), làm tròn xuống lô 100.

## 6. `decide()`: thứ tự xét

Chế độ định giá mới (mặc định):

1. Không `candidate` → `WAIT_SETUP`.
2. Có `blockers` → `BLOCKED`.
3. Giá quá `entryReferenceHigh` × (1 + `maxChasePct`, mặc định 2,5%) → `EXTENDED`.
4. `countertrend` mà chưa bật → `COUNTERTREND_OFF`.
5. Không ticket hoặc mức giá sai → `NO_PLAN`.
6. Giá ≤ SL → `BLOCKED`. Giá ≥ TP1 → `EXTENDED`.
7. Xét thăm dò sớm (bên dưới).
8. `zone = null` → `NO_PLAN` (dự phóng), `LOW_RR` hoặc `LOW_REWARD`.
9. Chưa đủ xác nhận (`triggerOk` và mọi `lead`, `confirm`) và không thăm dò → `WAIT_BREAKOUT` / `WAIT_CONFIRMATION`.
10. Giá ngoài vùng → `WAIT_PRICE`. Còn cản cung sát → `WAIT_CONFIRMATION`. Dưới 100 cp → `NO_PLAN`.
11. Thăm dò hoặc ngược xu hướng → `PROBE` (50% ngân sách). Còn lại → `BUY_NOW`.

Chế độ `CLASSIC` dùng chung bước 1–7, sau đó xét theo `minRR`, `maxBuyPrice`, `maxProfitBuyPrice` thay cho `zone`.

**Thăm dò sớm tại hỗ trợ** cần đồng thời:
- `allowEarlyProbe`; playbook thuộc `MA_BB`, `DG_RETEST`, `PULLBACK`, `MA_RETEST`, `ICHI_RETEST`;
- nếu ngược xu hướng: đã bật `allowCountertrend` và không phải `PULLBACK`;
- `earlySupportEligible`; giá ≤ mép trên vùng;
- mọi `lead` đạt; `triggerOk` hoặc `earlyTriggerOk`; thiếu tối đa 1 `confirm`.

## 7. Chọn playbook chính (`selectPlaybook`)

Chỉ xét `candidate` thuộc họ chủ đạo. Thứ tự: `BUY_NOW` > `PROBE` > (các trạng thái chờ, cộng thêm nếu ticket còn khả thi) > ... > `BLOCKED`. Hai ngoại lệ: `COUNTERTREND_OFF` mà giá đang trong vùng được ưu tiên để người dùng thấy; `NO_PLAN` nhưng đã kích hoạt xếp trên `EXTENDED`. Hòa thì so điểm checklist, rồi trọng số bằng chứng đạt, rồi id.

`analysis.ticket` là `null` khi quyết định là `EXTENDED`. `analysis.score` là điểm sức mạnh STRENGTH-1, **không** phải điểm playbook.

## 8. Admission (`recommend/engine.ts`)

Lần lượt: `row.status = OK`; giá > 0; ≥ 60 nến; GTGD20 ≥ 3 tỷ (hoặc `minValue` nếu cao hơn); có VNINDEX. Sau đó: cùng ngày với VNINDEX. Ở Live: không dùng dữ liệu "tương lai", nến đã chốt, khối lượng > 0, không phải demo, regime khác `UNKNOWN`. Trượt thì `status = BLOCKED`, `excluded`.

## 9. Focus (`focus.ts`)

**Thang điểm khi `strategyLeads = all`:**

| Thành phần | Điểm | Đạt khi |
| --- | --- | --- |
| MA9/MA20 | 20 | giá ≥ MA20 và MA9 ≥ MA20 |
| Nền / retest | 25 | 25: bám MA9 + BB nén; 20: test DG hoặc SMC retest; 15: BB nén hoặc playbook breakout/pullback |
| CMF | 15 | CMF20 ≥ 0 |
| Phân kỳ | 10 | có phân kỳ dương, không có âm xung đột |
| Sẵn sàng | 20 | 20: `BUY_NOW`/`PROBE`; 10: đang chờ giá/xác nhận |
| RS20 | 10 | lợi suất 20 phiên hơn VNINDEX |

Chọn họ chủ đạo riêng thì thang khác: thiết lập chủ đạo 40, tham khảo 10, sức mạnh 20, sẵn sàng 20, CMF 5, RS20 5.

**Loại (`NO_NEW`)** khi: dữ liệu/benchmark sai hoặc cũ hơn 3 ngày; thiếu 21 phiên chung; phiên cuối không có KL; GTGD20 < 5 tỷ; (chỉ thang `all`) hai phiên đóng dưới MA9, phân kỳ âm kèm CMF âm hoặc mất MA9, DG ngày gãy; `EXTENDED`; độ phủ < 80, điểm < 60, hoặc điểm nền < 15.

**"Khớp được" (`executable`)**: có khoảng tới TP1; giá trong vùng; ≥ 100 cp; playbook là ứng viên, đã kích hoạt (hoặc thăm dò sớm); R:R ròng tại giá hiện tại đủ; không có `blockers`.

| Kết quả | Điều kiện |
| --- | --- |
| `PROBE` | thô là `PROBE`, (thăm dò sớm hoặc `allowCountertrend`), khớp được, không bị loại |
| `READY` | thô là `BUY_NOW`, thị trường không yếu, khớp được, không bị loại |
| `WAIT` | còn lại |

Thị trường yếu = `BEAR` hoặc `STRONG_BEAR`. `STRONG_BEAR` đóng hẳn, trừ ngoại lệ thử nghiệm (`alphaExposure` + `allowCountertrend` + playbook ngược xu hướng). Thăm dò sớm không tính ở `BEAR`.

Focus cũng trả `held` cho mã đang giữ: `REDUCE`, `PROTECT`, `HOLD`, `REVIEW`.

## 10. Đường cấu trúc

**Điều kiện đầu vào:** khung ngày, ≥ 22 nến đã chốt (lấy 510 nến cuối); phải có phân kỳ dương **hoặc** vùng FVG/OB tăng.

**Ứng viên:** mẫu hình tăng; lượt kiểm thử lại sau breakout; đáy hộp Darvas hoặc biên Wyckoff; đáy kênh tăng. Mỗi ứng viên cần kèm phân kỳ hoặc vùng khớp nhịp. Tối đa 3 dòng mỗi mã.

**Bốn kiểm tra kích hoạt:** chạm/vượt mốc; khối lượng (breakout theo ngưỡng mẫu, giữ đáy ≥ 0,8× trung bình 10, kiểm thử lại ≤ 0,9×); nến đóng ≥ 60% biên; có phân kỳ **đã xác nhận** hoặc vùng ở điểm vào đã phản ứng.

**Trạng thái:** `BLOCKED` (cổng chung) → `WATCH` (không ticket, không cản thật, thiếu lô) → `EXTENDED` (đã tới TP1 hoặc đóng > mép trên 2,5%) → `WAIT_CONFIRMATION` → `WAIT_PRICE` → `READY`.

**Cổng kế thừa:** từ Scanner (`data`, `liquidity`, `priceFloor`, `veto`), từ Focus (`data`, `liquidity`, `veto`, `policy`), cộng phân kỳ âm, cung áp đảo, và `BEAR`/`STRONG_BEAR`. Cổng điểm Focus (`focus`) **không** kế thừa: mã điểm Focus thấp vẫn có thể `READY` qua cấu trúc, nhưng ngưỡng 5 tỷ vẫn áp.

## 11. Ghép thành quyết định cuối (`prepareSignals`)

- `standard` = `READY`/`PROBE` của Focus nếu nến đã chốt, ngược lại `WAIT`.
- Nếu `standard = WAIT` và cấu trúc `READY` có ticket → `READY`, `source = STRUCTURE`.
- `WAIT` mà thô bị chặn hoặc có gate `veto`, `liquidity`, `policy`, `data` → `BLOCKED`.
- `alphaExposure` bật: co cỡ lệnh theo thang thị trường, không đủ thì hạ về `WAIT` (`EXPOSURE_SIZE`).
- `DecisionRecord.finalStatus`: `READY`, `PROBE`, `WAIT`, `BLOCKED`, `UNKNOWN`.
- Nhóm hiển thị (`classifyOpportunity`): `READY`, `PROBE`, `PRICE`, `TRIGGER`, `POLICY`, `ECONOMICS`, `MULTIPLE`, `NO_PLAN`, `DATA`.

## 12. Tra một gate

| `BuyGate.id` | Nghĩa | Xem ở |
| --- | --- | --- |
| `data` | dữ liệu, phiên, benchmark | mục 1, 8 |
| `liquidity`, `priceFloor` | thanh khoản, giá sàn lọc | mục 1, 8, 9 |
| `setup` | chưa có setup | mục 3 |
| `veto` | có blocker (thị trường, phân kỳ, cung) | mục 2 |
| `policy` | ngược xu hướng, thị trường yếu, ngoài họ chủ đạo, tỷ trọng | mục 2, 9, 11 |
| `plan` | thiếu ticket, quá vùng, chỉ có mục tiêu dự phóng | mục 4, 5 |
| `price`, `volume`, `confirmation` | chờ giá / khối lượng / xác nhận | mục 3, 6 |
| `reward`, `rr` | biên mỏng / R:R thiếu | mục 5 |
| `budget` | không đủ 1 lô | mục 5 |
| `focus` | không đạt yêu cầu ưu tiên | mục 9 |

## Cờ thử nghiệm và phiên bản

`alpha*` mặc định tắt: `alphaExitMa9`, `alphaDivUnified`, `alphaExposure`, `alphaTurn`, `alphaHold`, `alphaGap`, `alphaBlueSky`, `alphaRunner`, `alphaSector`, `alphaFlow`, `alphaRank`, `alphaTrend`. Không bật mặc định khi chưa có đối chứng.

`POLICY_VERSION = 'TPLUS-1.130'` (`decision/snapshot.ts`), `PRICE_VERSION = 'PRICE-2'`.

## Khi sửa

Chạy `npm test` và `npm run audit:decision-parity -- --verify`. Muốn đo một thay đổi trước khi áp dụng: `decision/research-policy.ts`, `policy-study.ts`. Test gần nhất: `tests/execution.test.ts`, `entry-pricing.test.ts`, `structure-confluence.test.ts`, `decision-run.test.ts`.
