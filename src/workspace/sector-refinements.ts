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
const byCompany:Readonly<Record<string,readonly [parentId:string,sector:RefinedSector,source?:string]>>={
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
