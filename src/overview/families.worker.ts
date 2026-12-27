// Một worker làm một trong hai việc: chạy rule cho một nhóm mã, hoặc gộp kết quả cuối cùng.
import {runSymbol,buildReport} from './families-core';

self.onmessage=(e:MessageEvent)=>{
  const {index,regimes,settings,jobs,results}=e.data;
  if(results){self.postMessage({final:buildReport(index,regimes,results)});return;}
  for(const {order,quote} of jobs)self.postMessage({result:runSymbol(order,quote,index,regimes,settings)});
};
