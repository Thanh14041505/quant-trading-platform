/** Transcribed user screenshots 2026-10-25. These are source groups, not an
 * official sector taxonomy or a claim that every ticker is currently tradable.
 * Cropped rows are included only when readable in the adjacent screenshot. */
export const SCREENSHOT_GROUPS:Record<string,string[]>={
 '143611':'BSR PVD PVS OIL PLC PVC PVB PGC POS'.split(' '),
 '143704':'MSR NKG HSG MZG KSB DHC HHP VGS TVN KSV POM TNT SMC PAS TMB BKC'.split(' '),
 '143716':'BKC KCB AAH NBC GDA'.split(' '),
 '143729':'VSC HPG GEX GEE PVT GMD VVS ACV HAH PVP PAN VTP VOS HHS TOS'.split(' '),
 '143844':'HHS TOS PHP VEA CLI VTO REE SCS DXP PAC TCO HII CQN SHN NCT SGP'.split(' '),
 '143857':'SHN NCT SGP SGN MCP ILB LLM DL1 GSP PIV VGP MVN PGT DVP SAM'.split(' '),
 '143907':'BAF VNM MCH DBC HAG ANV SBT VHC NAF SAB HSL QNS IDI CAT SBG BIG'.split(' '),
 '143928':'IDI CAT SBG BIG MML HNG FMC HNM SEA VSF HPA KDC MCM SLS CTP'.split(' '),
 '143937':'DCL AMV FIT'.split(' '),
 '143945':['YEG'],
 '143956':'VGI FOX FOC'.split(' '),
 '144007':'ACB TCB STB SHB TPB EIB VPB HDB CTG MBB VCB LPB MSB BID VIB OCB'.split(' '),
 '144031':'VIB OCB NAB SSB BVB NVB ABB VAB PCB KLB PGB VBB BAB SGB'.split(' '),
 '144042':'VIC VHM VPI NVL KDH PDR VRE TCH CEO DXG NLG BCM DIG IDC VC3 HDC'.split(' '),
 '144053':'VC3 HDC SZC KBC KHG HDG DXS IJC TIG KSF SCR NTL CK8 VRC'.split(' '),
 '144147':'HQC NRC TAL LHG ASM SIP NTC CRE IDJ QCG LDG SZB NDN AGG'.split(' '),
 '144157':'FPT CMG ELC PSD'.split(' '),
 '144207':'DCM DPM GVR DDV CSV TDP PHR DPR DGC AAA DRI LAS BFC TRC DHB'.split(' '),
 '144221':'DHB APH HVT HRC PAT'.split(' '),
 '144234':'CII GEL CTD VCG HUT DPG HHV VTZ VGC PC1 MST HT1 LCG CTR FCN'.split(' '),
};
export const SCREENSHOT_WATCHLIST=[...new Set(Object.values(SCREENSHOT_GROUPS).flat())];
// Exact user-entered ticker strings: do not silently swap unfamiliar symbols.
export const TYPED_WATCHLIST='CSM CTF DRC TCM TNG MSH PTB VGT DMX HVH SHI GIL TTF LIX PPH NAG PNJ MSN MWG PET FRT DGW TLG AAN AFX TTH VPL VJC HVN SAS PLX GAS POW NT2 ASP TDM QTP HID HIO BGE GEG SJD PVG PPC TTA BVH PVI MIG ABI BMI VIX SSI ORS SHS VCI VND TCX HCM MBS CTS VCK AAS EVF FTS LPS BVS DSE F88 BSI VFS TIN VDS AGR SBS EVS KAI APS TCI ABW TVS APG PSI'.split(' ');

// Bổ sung cùng một nhóm vào các rổ cài sẵn để Scanner và Backtest dùng đúng mã.
export const REQUESTED_WATCHLIST = ['L14', 'THD', 'HTN', 'VCP'];
