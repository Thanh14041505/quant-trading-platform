// Đóng băng quy ước trước khi đối chiếu. Đổi ngưỡng phải có phiên bản nghiên cứu mới.
export const setupStudyConfig={
 version:'SETUP-STUDY-1',pricing:'SETUP-1',history:250,horizon:10,minSellSessions:3,
 development:.6,validationEnd:.8,smallSample:30,allowCountertrend:true,
 strategyLeads:'MA,ICHIMOKU,DIVERGENCE,BB,WYCKOFF,SMC',
} as const;
