export function HistoryProgress({run}){
 if(!run)return null;
 const {done,total,loaded,reused,missing,failed,skipped,issues,requests,status}=run;
 return <div className="hl-history-progress" role="status" aria-label="Tiến độ lịch sử P/E và P/B">
  <div><b>{status} · {done}/{total} mã</b><span>{requests} lượt gọi · {run.seconds} giây</span></div>
  <progress value={done} max={total} aria-label="Số mã đã kiểm tra"/>
  <div><span>Đủ P/E và P/B <b>{loaded+reused}</b> · Dùng lại {reused} · Tải mới {loaded}</span>
   <span>Thiếu chỉ tiêu {missing} · Lỗi tải {failed}</span></div>
  {skipped>0&&<p>Còn {skipped} mã chưa đồng bộ cơ bản. Đồng bộ các mã này trước khi tải lịch sử.</p>}
  {!!issues.length&&<details><summary>Chi tiết dữ liệu thiếu hoặc lỗi</summary>
   {issues.map((text,i)=><p key={i}>{text}</p>)}</details>}
  {done<total&&status!=='Đang tải'&&<p>Bấm tải lại cả danh sách để tiếp tục. Các mã đã đủ cùng kỳ sẽ được bỏ qua.</p>}
 </div>;
}
