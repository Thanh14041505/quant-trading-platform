// Lịch trong SPEC §0.4, chỉ đánh dấu ngày hiệu lực. Không suy ra quỹ đã mua hay bán.
// https://blogs.duanemorris.com/vietnam/2026/09/28/vietnam-is-now-an-emerging-market-what-exactly-changes-for-foreign-investors/
// https://www.lseg.com/content/dam/ftse-russell/en_us/documents/policy-documents/ftse-faq-document-vietnam-reclassification.pdf
const ftseDays=new Set(['2027-03-22','2027-06-21','2027-09-20']);
export const ftseNotice=(day?:string|null)=>day&&ftseDays.has(day)
 ?'FTSE · '+day+' · Phiên cơ cấu dự kiến, khối lượng và dòng tiền có thể chịu ảnh hưởng của quỹ.':null;

// Giả định thuế TNCN 5% trên cổ tức tiền mặt, không áp dụng cho giá bán hay cổ phiếu thưởng.
// https://kisvn.vn/en/hoc-dau-tu/thue-ban-co-phieu
export const netCashYield=(gross:number|null|undefined)=>gross!=null&&Number.isFinite(gross)?gross*.95:null;
