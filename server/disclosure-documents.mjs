// Human-reviewed first-party disclosure excerpts. CollectedAt records review
// collection, not when the issuer first made a document available to investors.
const NVL_IR = 'https://www.novaland.com.vn/Data/Sites/1/media/quan-h%E1%BB%87-%C4%91%E1%BA%A7u-t%C6%B0/2026/';
const NOVALAND = 'Công ty Cổ phần Tập đoàn Đầu tư Địa ốc No Va';
const collectedAt = Date.parse('2026-12-03T12:44:00Z');
const typeIssuer = {issuer:'NVL',issuerName:NOVALAND,role:'ISSUER',source:'ISSUER',verified:true,collectedAt,publishedAt:null};
const conversionRef = '46/2026-NQ.HĐQT-NVLG';

export const disclosureDocuments = [
  {
    ...typeIssuer,
    title:'CV 14/2026-CV-NVLG · Chậm thanh toán lãi trái phiếu',
    officialUrl:NVL_IR+'20260116/20260116_NVLG_CBTT_Cham_tra_lai_TP.pdf',
    sha256:'6b54b2cfe0e992e49f88ad20fbc506c501a912c5a7e416c79f04076bf070b031',
    evidenceDate:'2026-01-16',publicationDate:'2026-01-16',page:2,
    instrumentId:'NVLD2126009',instrumentBinding:{sentence:'Mã Trái Phiếu: NVLD2126009',page:1},
    sentence:'Công Ty chưa thể sắp xếp được nguồn tiền để kịp thời thanh toán tiền lãi Trái Phiếu vào ngày 16/01/2026.',
    notes:['Văn bản nêu chậm khoản lãi đến hạn, chưa tách số tiền lãi cụ thể. USD 305.390.720 là quy mô của lô trái phiếu được nêu trong văn bản.'],
  },
  {
    ...typeIssuer,
    title:'Nghị quyết 46/2026-NQ.HĐQT-NVLG · Phương án chuyển đổi',
    officialUrl:NVL_IR+'20261116/20261116_NVLG_NQ_HDQT_46_PHCP_CHUYEN_DOI_TP.pdf',
    sha256:'7ee6b562bd05d8b2cd2a934d21ace4ab9cc2d6c3349e0311f93769e7fe712219',
    evidenceDate:'2026-11-16',publicationDate:'2026-11-16',page:4,
    issuerBinding:{sentence:'CÔNG TY CỔ PHẦN TẬP ĐOÀN ĐẦU TƯ ĐỊA ỐC NO VA',page:1},
    eventRef:conversionRef,eventRefEvidence:conversionRef,
    sentence:'Thông qua phương án phát hành cổ phiếu để chuyển đổi một phần Trái Phiếu theo Thông Báo Chuyển Đổi:',
    debtVnd:94497361920,sharesAdded:2779328,
    debtAmountSentence:'16 (Mười sáu) Trái Phiếu với tổng giá trị chuyển đổi là 3.785.952 USD … tương đương 94.497.361.920 đồng',
    sharesAmountSentence:'Tổng số lượng cổ phiếu phát hành để chuyển đổi: 2.779.328 cổ phiếu',
    notes:['Phương án cho 16 trái phiếu với giá trị nợ chuyển đổi dự kiến 94.497.361.920 đồng và 2.779.328 cổ phiếu dự kiến phát hành. Báo cáo 361 mới ghi kết quả thực hiện và mã trái phiếu.'],
  },
  {
    ...typeIssuer,
    title:'Báo cáo 361/2026-CV-NVLG · Kết quả chuyển đổi',
    officialUrl:NVL_IR+'20261120/20261120_NVLG_BCKQ_361_CHUYEN_DOI_TP.pdf',
    sha256:'71d68b7514d0a35a41d2155eb07461a5a9187783ef356c17cb8c8b5a681a8d96',
    evidenceDate:'2026-11-16',publicationDate:'2026-11-20',page:5,
    instrumentId:'NVLD2126009',instrumentBinding:{sentence:'Mã trái phiếu: NVLD2126009',page:4},
    eventRef:conversionRef,eventRefEvidence:conversionRef,
    sentence:'Tổng khối lượng trái phiếu đã chuyển đổi đợt này: 16 trái phiếu (Mười sáu trái phiếu)',
    debtVnd:94497361920,sharesAdded:2779328,
    debtAmountSentence:'Tổng giá trị trái phiếu đã chuyển đổi đợt này (theo mệnh giá điều chỉnh) … tương đương 94.497.361.920 đồng',
    sharesAmountSentence:'Số cổ phiếu đã phát hành: 2.779.328 cổ phiếu',
    notes:['Báo cáo nêu 16 trái phiếu đã chuyển đổi thành 2.779.328 cổ phiếu. Nợ chuyển đổi theo giá trị điều chỉnh tương đương 94.497.361.920 đồng (3.785.952 USD), khác với vốn điều lệ tăng theo mệnh giá cổ phiếu.'],
  },
  {
    ...typeIssuer,
    title:'Nghị quyết 51/2026-NQ.HĐQT-NVLG · Đăng ký tăng vốn điều lệ',
    officialUrl:NVL_IR+'20261201/20261201_NVLG_NQ_HDQT_51_TANG_VDL_SAU_PH.pdf',
    sha256:'561c3f614f5f22941718d0a17e83972f73a0788e5899f66ca8db6f771d6d8c64',
    evidenceDate:'2026-12-01',publicationDate:'2026-12-01',page:3,
    issuerBinding:{sentence:'CÔNG TY CỔ PHẦN TẬP ĐOÀN ĐẦU TƯ ĐỊA ỐC NO VA',page:1},
    eventRef:conversionRef,eventRefEvidence:conversionRef,
    sentence:'Thông qua việc đăng ký tăng vốn điều lệ của Công Ty sau khi phát hành cổ phiếu để chuyển đổi Trái Phiếu',
    notes:['Bước mới ngày 01/12 là thông qua việc đăng ký thay đổi vốn điều lệ sau phát hành, có dẫn Nghị quyết 46 và Công văn 11759 của UBCKNN. Mức tăng vốn theo mệnh giá là 27.793.280.000 đồng, lên 24.065.843.800.000 đồng. Không cộng lại số cổ phiếu hay nghĩa vụ chuyển đổi đã ghi ở báo cáo kết quả.'],
  },
  {
    issuer:'KLB',issuerName:'Ngân hàng TMCP Kiên Long',role:'ISSUER',source:'EXCHANGE',verified:true,collectedAt,
    title:'Bản cáo bạch niêm yết trái phiếu KLB125016',
    officialUrl:'https://owa.hnx.vn/ftp/cims/2025/11_W2/000000015538427_1._BCB_Niem_yet_KLB125016_compressed.pdf',
    facsimileUrl:'https://cafef1.mediacdn.vn/download/211025/hnx-ban-cong-bo-thong-tin-cua-ngan-hang-tmcp-kien-long-klb125016-0-60021712.pdf',
    sha256:null,
    evidenceDate:'2026-12-03',publicationDate:null,publishedAt:null,page:142,
    section:'Điều khoản 10.5 · trang in 139',instrumentId:'KLB125016',
    sentence:'Trường hợp vào Ngày Thanh Toán Lãi … mà Người Sở Hữu Trái Phiếu không nhận được tiền thanh toán Lãi và/hoặc Gốc mà không phải do lỗi',
    notes:['Đoạn trên quy định cách xử lý nếu xảy ra tình huống giả định. Chưa xác định được giờ hoặc ngày đăng bản cáo bạch trên nguồn chính thức. Bản đọc đối chiếu được lưu ở trang PDF 142.'],
  },
  {
    issuer:'BNA',issuerName:'Công ty cổ phần Tập đoàn Đầu tư Bảo Ngọc',role:'ISSUER',source:'EXCHANGE',verified:true,collectedAt,
    title:'HNX · Quyết định 876/QĐ-SGDHN đưa BNA vào cảnh báo',
    officialUrl:'https://owa.hnx.vn/ftp/cims/2026/7_W2/000000016565146_BNA_CB_260707_153911_1.pdf',
    sha256:null,
    evidenceDate:'2026-07-07',publicationDate:'2026-07-08',publishedAt:Date.parse('2026-07-08T08:41:00+07:00'),page:1,
    section:'Điều 1, Điều 3',
    sentence:'Đưa cổ phiếu BNA của Công ty cổ phần Tập đoàn Đầu tư Bảo Ngọc vào diện bị cảnh báo',
    effectiveSentence:'Quyết định này có hiệu lực kể từ ngày 10/7/2026.',
    notes:['Quyết định ký 07/07/2026, được HNX đăng lúc 08:41 ngày 08/07/2026 và có hiệu lực từ 10/07/2026. Đây là bản ghi lịch sử. Tình trạng giao dịch hiện tại cần đối chiếu công bố mới nhất.'],
  },
];
