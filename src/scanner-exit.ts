import {exitPlanDefaults,type ExitPlan} from './exit-engine';
import {manageConfig} from './alpha/manage';

/**
 * Lối thoát để backtest GẦN với cách quản trị phiếu lệnh Scanner: chốt 50% tại 2R, phần còn lại trailing ATR.
 * Chỉ là xấp xỉ: phiếu thật lấy TP1 theo kháng cự (một mức giá), còn backtest tính theo bội số rủi ro.
 */
export const scannerExitPlan=():ExitPlan=>({...exitPlanDefaults(),mode:'ATR',atrPeriod:manageConfig.period,
 atrMultiple:manageConfig.multiple,partialPct:50,partialR:2,timeExit:'NONE',strongResistance:false});
