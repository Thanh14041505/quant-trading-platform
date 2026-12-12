const BOARD_SOURCE='https://brokerdesk.opvia.vn/#bang-gia';
const CATALOG_SOURCE='https://api-finfo.vndirect.com.vn/v4/industry_classification?page=1&size=500';

type RefinedSector={
  id:string;
  name:string;
  parentId:string;
  taxonomyVerified:string;
  source:string;
};

const specialistSector=(id:string,name:string,parentId:string,source:string,taxonomyVerified:string):RefinedSector=>
  ({id,name,parentId,source,taxonomyVerified});

const rubber=specialistSector('1300:rubber','Cao su tự nhiên','1300',BOARD_SOURCE,'Finlens · nhóm doanh nghiệp trồng và khai thác cao su tự nhiên');
const plastics=specialistSector('1300:plastics','Nhựa & sản phẩm nhựa','1300',BOARD_SOURCE,'Finlens · nhóm doanh nghiệp nguyên liệu và sản phẩm nhựa');
const fertilizer=specialistSector('1300:fertilizer','Phân bón','1300',BOARD_SOURCE,'Finlens · nhóm doanh nghiệp sản xuất hoặc kinh doanh phân bón');
const marine=specialistSector('2700:marine','Cảng biển & vận tải biển','2700',BOARD_SOURCE,'Finlens · cảng, khai thác tàu và logistics hàng hải');
const airportServices=specialistSector('2700:airport-services','Hạ tầng & dịch vụ hàng không','2700',BOARD_SOURCE,'Finlens · quản lý sân bay và dịch vụ mặt đất');
const packaging=specialistSector('2700:packaging','Bao bì & đóng gói','2700',CATALOG_SOURCE,'Finlens · VNDirect cấp 4 nhóm 2723 và đối chiếu bảng ngành');
const industryEquipment=specialistSector('2700:equipment','Thiết bị điện & máy công nghiệp','2700',CATALOG_SOURCE,'Finlens · VNDirect cấp 4 nhóm 2733 và 2757');
const textiles=specialistSector('3700:textiles','Dệt may & giày dép','3700',CATALOG_SOURCE,'Finlens · VNDirect cấp 4 nhóm 3763 và 3765');
const electricity=specialistSector('7500:electricity','Điện & năng lượng','7500',CATALOG_SOURCE,'Finlens · VNDirect cấp 4 nhóm 7535 và 7537');
const water=specialistSector('7500:water','Cấp thoát nước','7500',CATALOG_SOURCE,'Finlens · VNDirect cấp 4 nhóm 7577');

// A few leaf codes span unrelated operating businesses. Apply audited company-level
// refinements only when the broad code matches the catalog reviewed for that symbol.
const steel=specialistSector('1757','Thép','1700',CATALOG_SOURCE,'VNDirect cấp 4 · Thép và tôn mạ');
const coal=specialistSector('1771','Than đá','1700',CATALOG_SOURCE,'VNDirect cấp 4 · Than đá');
const fuels=specialistSector('0537','Lọc và phân phối xăng dầu','0500',CATALOG_SOURCE,'VNDirect cấp 4 · Dầu khí tổng hợp');
const reviewed=(symbol:string,parent:string,sector:RefinedSector):[string,RefinedSector,string]=>
  [parent,{...sector,taxonomyVerified:'Hồ sơ hoạt động doanh nghiệp · VNDirect'},'https://api-finfo.vndirect.com.vn/v4/company_profiles?q=code:'+symbol];
const issuers=(parent:string,suffix:string,name:string,symbols:string)=>{
  const sector=specialistSector(parent+':'+suffix,name,parent,CATALOG_SOURCE,'Hồ sơ hoạt động doanh nghiệp');
  return Object.fromEntries(symbols.split(' ').map(s=>[s,reviewed(s,parent,sector)]));
};

const byCompany:Readonly<Record<string,readonly [parentId:string,sector:RefinedSector,source?:string]>>={
  GDA:reviewed('GDA','2300',steel),AAH:reviewed('AAH','1700',coal),
  PAT:reviewed('PAT','0500',specialistSector('1300','Hóa chất','1300',CATALOG_SOURCE,'Phốt pho')),
  PPT:reviewed('PPT','7500',fuels),GSP:reviewed('GSP','7500',marine),
  BMP:reviewed('BMP','2300',plastics),NTP:reviewed('NTP','2300',plastics),SAS:reviewed('SAS','2700',airportServices),
  KSB:reviewed('KSB','1700',specialistSector('2300:stone','Đá xây dựng','2300',CATALOG_SOURCE,'Khai thác đá')),
  ...issuers('2300','stone','Đá xây dựng','DHA VLB'),
  ...issuers('2300','cement','Xi măng','HT1 BCC BTS HOM'),
  ...issuers('3500','seafood','Thủy sản','VHC ANV FMC IDI MPC SEA'),
  ...issuers('3500','livestock','Chăn nuôi & thịt','DBC BAF MML HPA'),
  ...issuers('3500','sugar','Mía đường','SBT SLS QNS'),
  ...issuers('3500','milk','Sữa','VNM MCM'),
  ...issuers('3500','crops','Nông sản','NAF HAG'),
  DPR:['1300',rubber],DRI:['1300',rubber],GVR:['1300',rubber],
  HRC:['1300',rubber,'https://dstock.vndirect.com.vn/tong-quan/HRC'],PHR:['1300',rubber],TRC:['1300',rubber],
  AAA:['2700',plastics,'https://anphatbioplastics.com/'],APH:['1300',plastics,'https://anphatholdings.vn/'],
  HII:['1700',plastics,'https://antienindustries.com/'],PCH:['2300',plastics,'https://picomat.vn/'],VTZ:['3700',plastics],
  BFC:['1300',fertilizer],DCM:['1300',fertilizer],DDV:['1300',fertilizer],
  DHB:['1300',fertilizer,'https://dstock.vndirect.com.vn/tong-quan/DHB'],DPM:['1300',fertilizer],LAS:['1300',fertilizer],
  CQN:['2700',marine],DVP:['2700',marine],DXP:['2700',marine],GMD:['2700',marine],HAH:['2700',marine],
  MVN:['2700',marine],PHP:['2700',marine],PVP:['2700',marine],PVT:['2700',marine],SGP:['2700',marine],
  VGP:['2700',marine],VGR:['2700',marine],VOS:['2700',marine],VSC:['2700',marine],VTO:['2700',marine],
  ACV:['2700',airportServices],NCT:['2700',airportServices],SCS:['2700',airportServices],SGN:['2700',airportServices],
  TDP:['1300',packaging,'https://thuanducjsc.vn/'],
};

const byLeaf:Readonly<Record<string,RefinedSector>>={
  '1757':steel,'1771':coal,'0537':fuels,
  ...Object.fromEntries([
    ['0500','0533','Khai thác dầu khí'],['0500','0573','Dịch vụ & thiết bị dầu khí'],
    ['1700','1737','Giấy'],['1700','1755','Kim loại màu'],['1700','1775','Khai khoáng'],
    ['2700','2771','Giao nhận & chuyển phát'],['2700','2777','Dịch vụ vận tải'],
    ['3300','3353','Ô tô'],['3300','3357','Săm lốp'],
    ['3500','3533','Sản xuất bia'],['3500','3537','Nước giải khát'],
    ['3500','3573','Nông sản & thủy sản khác'],['3500','3577','Sản xuất thực phẩm'],
    ['3700','3726','Nội thất'],['4500','4535','Thiết bị y tế'],['4500','4577','Dược phẩm'],
    ['5300','5337','Bán lẻ thực phẩm'],['5300','5373','Bán lẻ tổng hợp'],
    ['5700','5751','Hãng hàng không'],['5700','5753','Khách sạn'],['5700','5759','Du lịch'],
    ['7500','7573','Khí & LPG'],['9500','9578','Thiết bị viễn thông'],
  ].map(([parent,id,name])=>[id,specialistSector(id,name,parent,CATALOG_SOURCE,'VNDirect cấp 4 · '+id)])),
  '2353':specialistSector('2353','Vật liệu xây dựng','2300',CATALOG_SOURCE,'VNDirect cấp 4 nhóm 2353'),
  '2357':specialistSector('2357','Xây dựng công trình','2300',CATALOG_SOURCE,'VNDirect cấp 4 nhóm 2357'),
  '2723':packaging,'2733':industryEquipment,'2757':industryEquipment,
  '3763':textiles,'3765':textiles,
  '7535':electricity,'7537':electricity,'7577':water,
};

export function refineTradingSector(symbol:string,parentId:string,leafId:string|undefined) {
  const company=Object.hasOwn(byCompany,symbol)?byCompany[symbol]:undefined;
  if(company?.[0]===parentId){
    const [,sector,source]=company;
    return source?{...sector,source}:sector;
  }

  const leaf=leafId?byLeaf[leafId]:undefined;
  if(leaf?.parentId===parentId)return leaf;
  return undefined;
}
