import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {FlowTurns} from '../src/market-map/FlowTurns.jsx';
import {demoFeeds} from '../src/model';
test('Market Map renders four transition lists, industry scope and historical study on demo data',()=>{
 const symbols=['MBB','ACB','TCB','HPG','FPT'];
 const html=renderToStaticMarkup(<FlowTurns feeds={demoFeeds(symbols,200)} symbols={symbols} membership={{MBB:{id:'bank',name:'Ngân hàng'}}} mode="demo" busy={false} active={true} onOpen={()=>{}} syncIndustries={()=>{}} loading={false}/>);
 for(const label of ['Mới cải thiện','Vừa xác nhận mạnh','Mới suy yếu','Vừa xác nhận yếu','Ngân hàng','Kiểm định lịch sử bốn tín hiệu','Ngoại ròng'])assert.ok(html.includes(label),label);
 assert.ok(!html.includes('Nhật ký tín hiệu đã quét'));
});
