import {writeFileSync} from 'node:fs';
import {LEGACY_FULL_WATCHLIST as previous,FULL_WATCHLIST as all,WATCHLIST_ADDED as added} from '../src/quant/config';
import {SCREENSHOT_GROUPS as screenshotGroups,TYPED_WATCHLIST as typed,REQUESTED_WATCHLIST as requested} from '../src/quant/watchlist-additions';

const method='Hợp theo thứ tự, bỏ mã trùng. Danh sách không xác nhận tình trạng niêm yết hay thanh khoản.';
const audit={method,previousCount:previous.length,addedCount:added.length,total:all.length,previous,added,screenshotGroups,typed,requested,all};
writeFileSync('docs/watchlist-audit-v1.7.json',JSON.stringify(audit,null,2)+'\n');
writeFileSync('docs/watchlist-v1.7.txt',all.join(', ')+'\n');
