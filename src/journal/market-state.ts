import type {Candle} from '../quant/types';
import {detectRegime} from '../quant/regime';
import {marketStance} from '../overview/horizons';
import {regimeSeries} from '../overview/regime-lab';
import type {Quote} from '../overview/market';
import type {MarketState} from './picks';

/** Chụp cả 3 định nghĩa trạng thái tại lúc ghi. Tách file để bảng kết quả không kéo theo RegimeLab. */
export const marketState=(index:Candle[],quotes:Quote[],breadth50:{above:number;covered:number}):MarketState=>({
  gate:detectRegime(index).regime,stance:marketStance(index,breadth50).label,series:regimeSeries(index,quotes).at(-1)??null});
