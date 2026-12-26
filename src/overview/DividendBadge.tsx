export function DividendBadge({dates}:{dates:readonly string[]|undefined}){
 if(!dates)return <small>Thiếu lịch quyền cùng phiên</small>;
 if(!dates.length)return null;
 return <small className="amber-text" title="Cửa sổ 5 ngày làm việc ước tính. Đối chiếu ngày nghỉ với lịch Sở.">
  Cổ tức trong kỳ giữ dự kiến · GDKHQ {dates.join(', ')}
 </small>;
}
