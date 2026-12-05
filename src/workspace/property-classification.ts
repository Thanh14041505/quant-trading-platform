/** Business-exposure overlay for the VNDirect real-estate parent. */
export type PropertyBucket = 'commercial' | 'industrial' | 'mixed' | 'unclassified';

export interface PropertyClassification {
  bucket: PropertyBucket;
  source: string;
  evidence: string;
}

/** Review date for the current business-exposure map. */
export const PROPERTY_CLASSIFICATION_AS_OF = '2026-12-05';

function entry(bucket: PropertyBucket, evidence: string, source: string): PropertyClassification {
  return {bucket, evidence, source};
}

export const PROPERTY_CLASSIFICATIONS: Readonly<Partial<Record<string, PropertyClassification>>> = {
  // Nhà ở, khu đô thị, mặt bằng thương mại và dịch vụ phân phối gắn trực tiếp với các dự án này.
  AGG: entry('commercial', 'An Gia phát triển căn hộ và nhà ở, gồm The Gió và Westgate.', 'https://angia.com.vn/vi/du-an.html'),
  CEO: entry('commercial', 'CEO Group phát triển nhà ở, đô thị và bất động sản nghỉ dưỡng Sonasea.', 'https://ceogroup.com.vn/du-an/sonasea-residences/'),
  CRE: entry('commercial', 'Cen Land cung cấp dịch vụ môi giới, phân phối và đầu tư dự án nhà ở.', 'https://www.cenland.vn/2/tin-tuc-su-kien/cen-land-bao-lai-nam-2025-tang-gan-80-dong-tien-kinh-doanh-dao-chieu-72925'),
  DIG: entry('commercial', 'DIC Group phát triển các khu đô thị, gồm DIC Victory City Hậu Giang và Đại Phước.', 'https://www.dic.vn/thong-tin-dic/mo-ban-599-san-pham-dat-nen-du-an-dic-victory-city-hau-giang-voi-uu-dai-dac-biet-danh-cho-co-dong-dig'),
  DXG: entry('commercial', 'Đất Xanh phát triển và phân phối dự án nhà ở như Gem Sky World và The Prive.', 'https://datxanh.vn/assets/uploads/myfiles/files/quan-he-co-dong/bao-cao-tai-chinh/2025/08/20250829%20-%20DXG%20-%20FS%20Col%201H2025.pdf#page=39'),
  DXS: entry('commercial', 'Đất Xanh Services cung cấp dịch vụ phát triển, phân phối dự án bất động sản.', 'https://datxanhservices.vn/wp-content/uploads/2026/04/DXS-BCTN-2025-VN-Final.pdf'),
  HDC: entry('commercial', 'HODECO phát triển khu đô thị và nhà ở như The Light City, Ecotown Phú Mỹ.', 'https://hodeco.vn/thong-cao-lam-ro-mot-so-noi-dung-lien-quan-ket-luan-thanh-tra-cac-du-an-the-light-city-va-ecotown-phu-my/'),
  HPX: entry('commercial', 'Hải Phát Invest phát triển và quản lý các dự án nhà ở.', 'https://haiphat.com.vn/uploads/up/root/shareholder/2024/03/11/22/01/bao1710147693_2974.pdf#page=48'),
  HQC: entry('commercial', 'Hoàng Quân tập trung nhà ở xã hội và thương mại, đồng thời tham gia dự án KCN gắn với nhà ở công nhân.', 'https://hoangquan.com.vn/vnt_upload/investor/04_2025/20240418_-_HQC_-_BAO_CAO_THUONG_NIEN_2024.pdf#page=37'),
  IDJ: entry('commercial', 'Hồ sơ IDJ ghi nhận đầu tư dự án nhà ở, thương mại và nghỉ dưỡng Apec.', 'https://owa.hnx.vn/ftp/cims/2024/4_W4/000000013653813_BCTN_IDJ_2023_1_compressed.pdf#page=41'),
  KDH: entry('commercial', 'Khang Điền phát triển và kinh doanh nhà ở, gồm The Privia và The Classia.', 'https://www.khangdien.com.vn/wp-content/uploads/2024/04/20240410-kdh-bao-cao-thuong-nien-nam-2023-2.pdf#page=59'),
  KHG: entry('commercial', 'Khải Hoàn Land tập trung vào môi giới, phân phối và phát triển dự án nhà ở.', 'https://khaihoanland.vn/quan_he_co_dong/bao-cao-thuong-nien-nam-2025/'),
  LDG: entry('commercial', 'Danh mục LDG gồm dự án căn hộ và khu dân cư như Saigon Intela.', 'https://ldggroup.vn/gioi-thieu/'),
  NLG: entry('commercial', 'Nam Long phát triển khu đô thị và nhà ở, gồm Waterpoint và Akari City.', 'https://www.namlongvn.com/phat-trien-khu-do-thi-nha-o/'),
  NTL: entry('commercial', 'Lideco đầu tư khu đô thị nhà ở, gồm khu đô thị mới Bắc Quốc lộ 32.', 'https://lideco.vn/khu-do-thi-moi-bac-quoc-lo-32/'),
  NVL: entry('commercial', 'Novaland phát triển nhà ở và khu đô thị, như Aqua City và các dự án đô thị khác.', 'https://www.novaland.com.vn/du-an/bat-dong-san-do-thi/du-an-dang-phat-trien/du-an-dang-phat-trien'),
  PDR: entry('commercial', 'Phát Đạt phát triển khu đô thị và nhà ở, gồm dự án Bắc Hà Thanh.', 'https://www.phatdat.com.vn/news/du-an-khu-do-thi-bac-ha-thanh-duoc-cap-giay-phep-xay-dung-giai-doan-2'),
  SCR: entry('commercial', 'TTC Land phát triển khu dân cư và bất động sản thương mại, gồm Đảo Kim Quy.', 'https://ttcland.vn/tin-tuc/tin-ttc-land/ttc-land-chinh-thuc-mo-rong-so-huu-tai-du-an-dao-kim-quy-len-8763'),
  SJS: entry('commercial', 'SJ Group xác định nhà ở là lĩnh vực cốt lõi, gồm Vista Nam An Khánh, Tiến Xuân và Văn La.', 'https://sjgroups.com.vn/gioi-thieu/'),
  TCH: entry('commercial', 'Xây dựng và kinh doanh BĐS chiếm khoảng 84% doanh thu hợp nhất niên độ kết thúc 31/03/2025. Công ty cũng kinh doanh ô tô.', 'https://www.hoanghuy.vn/images/uploadfiles/20250619%20-%20tch%20-%20bao%20cao%20tai%20chinh%20kiem%20toan%202024%20hop%20nhat.pdf#page=47'),
  TIG: entry('commercial', 'Thăng Long Invest phát triển khu nhà ở và bất động sản nghỉ dưỡng, gồm Vườn Vua.', 'https://tig.vn/vi/du-an.spp'),
  UNI: entry('commercial', 'Tổ chức phát hành UNI công bố quyền tài sản tại khu dân cư biệt thự biển Viễn Liên, Phú Quốc.', 'https://static2.vietstock.vn/vietstock/2026/7/24/1_uni_2026_7_24_37acf76_vi_2026_07_20_qd_hdqt_the_chap_qsdd_ben_thu_ba.pdf#page=2'),
  VHM: entry('commercial', 'Vinhomes phát triển, chuyển nhượng và vận hành khu đô thị nhà ở.', 'https://gcp-cdn.vinhomes.vn/cms-data/VIE_Vinhomes%20AR%202024_250416_compressed.pdf#page=19'),
  VPI: entry('commercial', 'Văn Phú phát triển các dự án khu đô thị, nhà ở và bất động sản thương mại.', 'https://vanphu.vn/wp-content/uploads/2025/04/Bao-Cao-Thuong-Nien-VPI-nam-2024.pdf#page=28'),
  VRE: entry('commercial', 'Vincom Retail phát triển và vận hành trung tâm thương mại cho thuê.', 'https://ir.vincom.com.vn/wp-content/uploads/2026/01/VRE_4Q2025-Earnings-Presentation_VN.pdf#page=2'),

  // Chủ đầu tư hoặc đơn vị vận hành KCN và nhà xưởng, có thể kèm đô thị hoặc tiện ích.
  BAX: entry('industrial', 'Thống Nhất phát triển hạ tầng và khai thác KCN Bàu Xéo cùng nhà ở công nhân.', 'https://bauxeo.com.vn/gioi-thieu-kcn-nha/'),
  BCM: entry('industrial', 'Becamex phát triển và vận hành các KCN Mỹ Phước, Bàu Bàng và mô hình công nghiệp–đô thị–dịch vụ.', 'https://becamex.com.vn/wp-content/uploads/2026/04/BAO-CAO-THUONG-NIEN-NAM-2025.pdf#page=42'),
  IDC: entry('industrial', 'IDICO ghi nhận cho thuê lại đất, hạ tầng và dịch vụ tại các KCN.', 'https://admin.idico.com.vn/uploads/VI_Annual_Report_2025_942f6f68b7.pdf#page=130'),
  IDV: entry('industrial', 'VPID vận hành KCN Khai Quang và phát triển dự án Sông Lô II, Châu Sơn, cụm công nghiệp Hồng Đức.', 'https://owa.hnx.vn/ftp/cims/2026/12_W1/000000017076312_EN_ReportAnnual2026.pdf#page=2'),
  KBC: entry('industrial', 'Kinh Bắc phát triển và kinh doanh các KCN Quang Châu, Tràng Duệ và các dự án đô thị đi kèm.', 'https://kinhbaccity.vn/'),
  LHG: entry('industrial', 'Long Hậu cho thuê đất công nghiệp và nhà xưởng xây sẵn.', 'https://longhau.com.vn/san-pham/nha-xuong-khu-cong-nghiep'),
  MH3: entry('industrial', 'Tổ chức phát hành là Công ty CP Khu công nghiệp Cao su Bình Long tại KCN Minh Hưng III.', 'https://owa.hnx.vn/ftp/cims/2026/8_W2/000000016724866_EN_noticeenterpriseregistrationcerti.signed.pdf#page=4'),
  NTC: entry('industrial', 'Nam Tân Uyên phát triển và khai thác hạ tầng KCN cùng tên.', 'https://namtanuyen.com.vn/fileuploads/files/tb%20c%E1%BB%95%20%C4%91%C3%B4ng%202025/vi_baocaoquantri_6t2025.pdf#page=1'),
  SIP: entry('industrial', 'Sài Gòn VRG phát triển KCN Đông Nam, Phước Đông và Lộc An–Bình Sơn cùng dịch vụ hạ tầng.', 'https://saigonvrg.com.vn/upload/sanpham/20250329-sip-bao-cao-tai-chinh-hop-nhat-nam-2024-sau-kiem-toan-va-cong-van-giai-trinhban-tieng-viet.pdf#page=53'),
  SNZ: entry('industrial', 'Tổng công ty Sonadezi phát triển và quản lý hệ thống KCN qua các đơn vị thành viên.', 'https://sonadezi.com.vn/vi/sonadezi-snz-day-manh-dau-tu-cac-du-an-moi-trong-giai-doan-2026-2030/'),
  SZB: entry('industrial', 'Sonadezi Long Bình kinh doanh hạ tầng các KCN Biên Hòa 2, Gò Dầu, Xuân Lộc.', 'https://szb.com.vn/vnt_upload/document/03_2026/VN_Baocaothuongnien2025.signed.pdf#page=8'),
  SZC: entry('industrial', 'Sonadezi Châu Đức cho thuê lại đất tại KCN Châu Đức và phát triển dự án đô thị, sân golf.', 'https://sonadezichauduc.com.vn/vnt_upload/download/03_2026/20260318_-_SZC_-_BCTC_Hop_nhat_2025_da_kiem_toan.pdf#page=30'),
  SZL: entry('industrial', 'Sonadezi Long Thành phát triển hạ tầng KCN Long Thành và khai thác kho xưởng cho thuê.', 'https://szl.com.vn/du_an/khu-cong-nghiep-long-thanh/'),
  TIP: entry('industrial', 'Tín Nghĩa Industrial Park Development khai thác hạ tầng KCN Tam Phước.', 'https://staticfile.hsx.vn/Uploads/UploadDocuments/2481267/20260721%20-%20TIP%20-%20BAO%20CAO%20TINH%20HINH%20QUAN%20TRI%20CTY%206%20THANG%20NAM%202026.pdf#page=3'),

  // Hỗn hợp khi có động lực độc lập đáng kể giữa hai mảng BĐS, hoặc giữa BĐS và ngành khác.
  ASM: entry('mixed', 'Sao Mai đầu tư bất động sản cùng chế biến thủy sản, thực phẩm và năng lượng.', 'https://saomaigroup.com/vn/gioi-thieu.html'),
  BIG: entry('mixed', 'BIG phân bổ vốn vào thương mại, khai thác tài sản bất động sản và các hoạt động khác.', 'https://biggroup.vn/introduce'),
  CIG: entry('mixed', 'COMA 18 phát triển KCN Kim Thành. Doanh nghiệp dự kiến ghi doanh thu cho thuê sau khi hoàn thiện hạ tầng và thu hút khách thuê.', 'https://coma18.vn/en/2026/04/dhdcd-coma18-tiep-tuc-cung-co-nen-tang-tang-truong-thuc-day-trien-khai-du-an-kcn-kim-thanh/'),
  CII: entry('mixed', 'CII có hạ tầng giao thông thu phí và dự án bất động sản Bắc Thủ Thiêm.', 'https://cii.com.vn/ket-qua-san-xuat-kinh-doanh/bao-cao-thuong-nien'),
  D2D: entry('mixed', 'D2D phát triển KCN Nhơn Trạch 2 và các dự án khu dân cư, như Lộc An.', 'https://www.d2d.com.vn/tin-cong-ty'),
  DPR: entry('mixed', 'Cao su Đồng Phú có hoạt động cao su và đầu tư vào Công ty CP KCN Bắc Đồng Phú.', 'https://doruco.com.vn/data/upload_file/File/2023/DPR%20BCTN%202022%20%28ph%C3%A1t%20h%C3%A0nh%29.pdf#page=44'),
  DTD: entry('mixed', 'Thành Đạt làm xây lắp và phát triển hạ tầng KCN Đồng Văn III.', 'https://owa.hnx.vn/ftp/cims/2025/4_W3/000000014818017_Baocaothuongnien2024_Vietver.pdf#page=69'),
  FIT: entry('mixed', 'F.I.T là tập đoàn đầu tư đa ngành với dược phẩm, hàng tiêu dùng, nông nghiệp và bất động sản.', 'https://fitgroup.com.vn/gioi-thieu/so-luoc-tap-doan/'),
  GVR: entry('mixed', 'Tập đoàn Cao su kinh doanh cao su, gỗ và hạ tầng khu công nghiệp.', 'https://bcsanluong.rubbergroup.vn/media/congbothongtin/20250420%20-%20GVR%20-%20Bao%20cao%20thuong%20nien%20nam%202024%20Final.pdf#page=14'),
  HDG: entry('mixed', 'Hà Đô có hai động lực lớn là điện (thủy điện, tái tạo) và phát triển bất động sản.', 'https://hado.com.vn/tap-doan-ha-do-tong-ket-nam-2025-linh-vuc-nang-luong-tang-truong-an-tuong-san-sang-but-pha-trong-nam-2026'),
  KOS: entry('mixed', 'Kosy công bố phát triển khu đô thị và năng lượng, gồm thủy điện.', 'https://kosy.vn/shareholder/2026-kos-cbtt-so-53-vv-bao-cao-thuong-nien-nam-2025/'),
  KSB: entry('mixed', 'Khoáng sản Bình Dương khai thác vật liệu và đầu tư hạ tầng KCN Đất Cuốc.', 'https://ksb.vn/wp-content/uploads/download-manager-files/20260420-KSB-Bao-cao-thuong-nien-2025_VN_SIGN.pdf#page=46'),
  NDN: entry('mixed', 'Monarchy đã ghi nhận phần lớn doanh thu. Công ty công bố khai thác tài sản và đầu tư tài chính trong thời gian chờ dự án mới.', 'https://ndn.com.vn/uploads/document/s1okoquvhmodfv3-446-ndn-cbtt-bao-cao-thuong-nien-nam-2025-ban-tieng-viet.pdf#page=21'),
  NRC: entry('mixed', 'NRC phát triển bất động sản và mở rộng hệ sinh thái dược phẩm, y tế, nông nghiệp.', 'https://nrc.com.vn/gioi-thieu/'),
  OCH: entry('mixed', 'One Capital Hospitality khai thác khách sạn cùng mảng thực phẩm Kem Tràng Tiền và Givral.', 'https://och.vn/wp-content/uploads/2026/05/OCH_CBTT-Nghi-quyet-Bien-ban-hop-DHDHCD-2026.pdf#page=103'),
  PHR: entry('mixed', 'Cao su Phước Hòa sản xuất cao su và có mảng công nghiệp qua đơn vị như KCN Tân Bình.', 'https://phr.vn/tin-tuc.aspx?catid=17&newsid=6347&pageview=1'),
  PXL: entry('mixed', 'KCN Dầu khí Long Sơn đang triển khai. Doanh thu thuần năm 2025 đến từ căn hộ và cho thuê mặt bằng tại dự án Huỳnh Tấn Phát.', 'https://www.longsonpic.vn/assets/uploads/myfiles/files/UPDATE%202026/VIETNAMESE/VI_PXL_BaoCaoThuongNien2025.pdf#page=33'),
  QCG: entry('mixed', 'Báo cáo giữa năm 2026 ghi bất động sản và cao su, đồng thời xác nhận chuyển nhượng các dự án điện trong kỳ.', 'https://quoccuonggialai.com.vn/images/QHCD/BCTC/88_20260829__QCG__BCTC_HOP_NHAT_SOAT_XET_BAN_NIEN_NAM_2026.pdf#page=13'),
  TAL: entry('mixed', 'Taseco Land phát triển khu đô thị và trực tiếp đầu tư KCN Taseco Đồng Văn III.', 'https://tasecoland.vn/public/upload/quanhecodong/cong-bo-thong-tin/2026/20261030-tal-bctc-hop-nhat-q3.2026.pdf#page=35'),
  TID: entry('mixed', 'Tín Nghĩa vận hành KCN và logistics, kinh doanh cà phê và xăng dầu.', 'https://tinnghiacorp.com.vn/ve-tin-nghia/'),
  TNT: entry('mixed', 'TNT công bố hoạt động bất động sản cùng thương mại tài nguyên, tài chính và M&A.', 'https://tnt-group.vn/gioi-thieu/'),
  VCG: entry('mixed', 'Vinaconex có cả tổng thầu xây dựng và đầu tư các dự án bất động sản, hạ tầng.', 'https://vinaconex.com.vn/public/gioi-thieu'),
  VGC: entry('mixed', 'Viglacera đầu tư khu công nghiệp và sản xuất vật liệu như kính, gạch, thiết bị vệ sinh.', 'https://viglacera.com.vn/storage/documents/quan-he-co-dong/bao-cao-thuong-nien/2026/bctn-2025-tv.pdf#page=22'),
  VIC: entry('mixed', 'Vingroup hợp nhất nhiều mảng, gồm bất động sản qua Vinhomes và công nghiệp–công nghệ qua VinFast.', 'https://www.vingroup.net/linh-vuc-hoat-dong'),

  VRC: entry('unclassified', 'Hồ sơ cho thấy danh mục đầu tư đa dạng. Cần thêm số liệu hiện tại để xác định động lực chính.', 'https://vrc.com.vn/danh-muc-dau-tu/'),
};
