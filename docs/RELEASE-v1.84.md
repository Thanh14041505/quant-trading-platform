# Finlens / T+ Lab v1.84.0 · Phân nhánh ngành và sóng theo độ lan tỏa

Ngày 05/12/2026 · nền `main@f48351b` (v1.83.0)

## Bất động sản

Đối chiếu 50 mã trong danh sách mở rộng của app thuộc nhóm 8600 của VNDirect vào 05/12 với báo cáo thường niên, hồ sơ công bố và dự án của doanh nghiệp. Cách phân nhóm dùng hoạt động kinh doanh chính hoặc động lực đã có bằng chứng tại mã niêm yết. Nhóm thương mại bao gồm nhà ở, trung tâm thương mại và dịch vụ trực tiếp gắn với các dự án đó. Với doanh nghiệp đa mảng, ghi nhận dự án KCN riêng và giữ một nhóm đọc độc lập. [Danh mục ngành VNDirect](https://api-finfo.vndirect.com.vn/v4/industry_classification?page=1&size=500) · [Báo cáo ngành KCN](https://shinhansec.com.vn/vi/trung-tam-nghien-cuu/2990/bat-dong-san-khu-cong-nghiep-von-fdi-tang-vot-thuc-day-nhu-cau.html)

| Nhánh trong danh sách mặc định | Mã |
| --- | --- |
| Thương mại và nhà ở · 24 | AGG, CEO, CRE, DIG, DXG, DXS, HDC, HQC, IDJ, KDH, KHG, LDG, NLG, NTL, NVL, PDR, SCR, SJS, TCH, TIG, UNI, VHM, VPI, VRE |
| Khu công nghiệp · 8 | BCM, IDC, KBC, LHG, NTC, SIP, SZB, SZC |
| Đa mảng · 17 | ASM, BIG, CIG, CII, FIT, HDG, KOS, NDN, NRC, OCH, PXL, QCG, TAL, TNT, VCG, VGC, VIC |
| Chưa phân nhánh · 1 | VRC |

- **PXL** có dự án KCN Long Sơn và doanh thu căn hộ, mặt bằng thương mại thực tế. **VGC** có KCN và vật liệu xây dựng. **TAL** có cả khu đô thị và dự án KCN. **GVR**, **PHR** và **DPR** có liên hệ KCN qua phát triển hoặc chuyển đổi đất cao su. App ghi chú bằng chứng đó trên mã và giữ các doanh nghiệp này theo nhóm kinh doanh của nguồn. [BCTN PXL](https://www.longsonpic.vn/assets/uploads/myfiles/files/UPDATE%202026/VIETNAMESE/VI_PXL_BaoCaoThuongNien2025.pdf#page=33) · [BCTN VGC](https://viglacera.com.vn/storage/documents/quan-he-co-dong/bao-cao-thuong-nien/2026/bctn-2025-tv.pdf#page=22) · [BCTC TAL](https://tasecoland.vn/public/upload/quanhecodong/cong-bo-thong-tin/2026/20261030-tal-bctc-hop-nhat-q3.2026.pdf#page=35) · [VNDirect · đất cao su và KCN](https://www.vndirect.com.vn/Navigating2026_VNDIRECT.pdf#page=156)
- Danh sách mã đã rà có thêm IDV, SZL, TIP, BAX, MH3 và SNZ cho rổ tùy chọn. Có 64 hồ sơ trong bản phân loại, gồm một số mã liên quan ngoài nhóm 8600. Mã chưa kiểm chứng hiện nhãn chưa phân nhánh. Mở chi tiết mã để xem căn cứ và liên kết. [Danh mục hồ sơ từng mã](../src/workspace/property-classification.ts)

## Ngân hàng và chứng khoán

- Mỗi ngành có hàng tổng và lớp **vốn hóa lớn**, **vốn hóa nhỏ**. Dùng `MARKETCAP` tính bằng VNĐ của VNDirect Finfo, lấy ngày gần nhất tại hoặc trước phiên xét và cách tối đa bảy ngày lịch. Ngưỡng lớn do app chọn là **100.000 tỷ** với ngân hàng và **20.000 tỷ** với chứng khoán. Ngưỡng cố định để lần đổi rổ không đổi cách phân lớp. Số thiếu, cũ hoặc mâu thuẫn để nhãn chưa rõ vốn hóa, vẫn có mặt trong ngành cha. [VNDirect · tỷ số MARKETCAP](https://api-finfo.vndirect.com.vn/v4/ratios?q=code%3AVCB%2CKLB%2CSSI%7EratioCode%3AMARKETCAP%7EreportDate%3Agte%3A2026-11-27%7EreportDate%3Alte%3A2026-12-04&sort=reportDate%3Adesc%2Ccode%3Aasc&size=500&page=1)
- Nghiên cứu chứng khoán dùng nhánh dịch vụ đầu tư 8777, tách khỏi nhóm quỹ và phần tài chính khác. PCB là PVcomBank theo hồ sơ HNX. App nhận mã này là ngân hàng cả khi dùng bản phân ngành cũ. Đã kiểm tra 28 ngân hàng và 43 mã chứng khoán có vốn hóa đúng phiên 04/12 trong mẫu đối chiếu nguồn. [HNX · PCB](https://www.gov.hnx.vn/vi-vn/cophieu-etfs/chi-tiet-chung-khoan-uc-pcb.html)

## Đọc sóng ngành

- Xem **Khuyến nghị tổng hợp → Dòng tiền ngành** hoặc **Market Map → Sóng ngành**. Chọn nhóm để thấy bằng chứng và các mã trong rổ. **MarketCarpets** hiện lớp vốn hóa bên trong ngành. **Ma trận cổ phiếu** cho lọc lớp sau khi chọn ngành. Mục Mua T+, Kế hoạch phiên tới, Scanner, chi tiết mã và Hold có bối cảnh ngành và lớp của mã ở phiên đang xét.
- So hai cửa sổ 5 phiên liền kề trên lịch VNINDEX đã chốt, giá rổ bình quân ngang trọng số và GTGD khớp lệnh cùng tập mã. Cần ít nhất 3 mã và độ phủ 70% trong nhóm lẫn rổ. Với lớp vốn hóa, cần thêm vốn hóa đã định ngày cho ít nhất 70% số mã ngành cha. Các nhóm con và ngành cha đọc độc lập, mỗi mã vào số rổ một lần.
- Trạng thái **Sóng lan tỏa** cần ít nhất 60% mã trong nhóm tăng và 60% vượt rổ, trung vị nhóm hơn rổ từ 0,5 điểm %, và có gia tốc hoặc sức mạnh từ kỳ trước. GTGD nhóm cần tăng ít nhất 10% và tăng tỷ trọng rổ. Ít nhất 50% mã có GTGD đủ kỳ cần vừa tăng giá vừa tăng GTGD trên 5%. Khi bỏ mã có GTGD lớn nhất khỏi cả hai kỳ, phần còn lại vẫn phải tăng. Đây là phép đọc từ giá và GTGD khớp lệnh. Điều kiện mua của từng mã lấy từ setup, vùng giá và ticket.

## Kiểm chứng và bàn giao

- Rổ VNDirect 61 mã đủ giá và GTGD khớp lệnh đến 04/12. **Ngân hàng vốn hóa nhỏ** có 8/9 mã tăng, 7/9 vượt rổ, trung vị **+8,91%**. GTGD **+118,66%**, bỏ KLB vẫn **+119,79%**. Ngành tổng có 15/17 mã tăng, 8/17 vượt rổ và hiện **Chưa đồng thuận**. Nhóm lớn chỉ có 1/8 mã vượt rổ. Trên cùng mẫu, hai lớp chứng khoán đều chưa ghi nhận sóng. [VNDirect · phiên 04/12](https://www.vndirect.com.vn/en/vietnam-daily-market-recap-december-4/)
- Tái lập OHLCV và khớp lệnh tới **10/11**, áp phân nhóm doanh nghiệp đã rà hiện tại. **Thương mại / nhà ở** có 9/9 mã tăng, 7/9 vượt rổ, trung vị **+10,81%**, GTGD **+47,16%**. **KCN** có 9/10 mã tăng nhưng chỉ 2/10 vượt rổ, trung vị **+2,66%**. Nhóm BĐS gộp cho kết quả phân hóa, trong khi nhóm thương mại đạt sóng lan tỏa. [VNDirect · phiên 10/11](https://www.vndirect.com.vn/la-ban-thi-truong-10-11-2026-vn-index-tang-17-bat-dong-san-dan-dat-da-tang/)
- Kiểm thử bằng tình huống thiếu vốn hóa, thiếu phiên, GTGD tăng do một mã, mã tăng nhưng GTGD yếu, và nến đang mở. Phân loại BĐS là hồ sơ rà ở thời điểm hiện tại. Để kiểm định giao dịch dài hạn cần tái dựng thành viên ngành tại từng thời điểm và so cơ hội có ticket hợp lệ, chi phí và kết quả khi hàng về giữa các trạng thái sóng.
