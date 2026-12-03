// Amounts in VND billions, shares in millions; output in VND per share.
export const models={
 rnav:['RNAV',['Giá trị tài sản thuộc DN sau chi phí và thuế (tỷ đ)','Tổng nghĩa vụ còn lại (tỷ đ)','CP lưu hành (triệu)']],
 ev:['EV/EBITDA',['EBITDA chuẩn hóa (tỷ đ)','EV/EBITDA tham chiếu (x)','Nợ ròng và quyền lợi ngoài cổ đông thường (tỷ đ)','CP lưu hành (triệu)']],
 dcf:['DCF · FCFF hai giai đoạn',['FCFF năm cơ sở (tỷ đ)','Tăng trưởng FCFF năm 1–5 (%)','WACC (%)','Tăng trưởng vĩnh viễn (%)','Nợ ròng và quyền lợi ngoài cổ đông thường (tỷ đ)','CP lưu hành (triệu)']],
 roic:['ROIC',['NOPAT TTM (tỷ đ)','Vốn đầu tư đầu kỳ (tỷ đ)','Vốn đầu tư cuối kỳ (tỷ đ)']],
 eps:['P/E chuẩn hóa',['EPS bình quân qua chu kỳ đã điều chỉnh sự kiện vốn (đ/CP)','P/E tham chiếu (x)']]
};
export function scenario(key,values){
 if(!models[key]||values.length!==models[key][1].length||!values.every(Number.isFinite))return null;
 const [a,b,c,d,e,f]=values;
 if(key==='roic')return b>0&&c>0?2*a/(b+c):null;
 if(key==='eps')return a>0&&b>0?a*b:null;
 if(key==='rnav')return a>=0&&b>=0&&c>0?(a-b)*1000/c:null;
 if(key==='ev')return a>0&&b>0&&d>0?(a*b-c)*1000/d:null;
 if(a<=0||b<=-100||c<=0||d>=c||d<=-100||f<=0)return null;
 let flow=a,pv=0;
 for(let i=1;i<=5;i++){flow*=1+b/100;pv+=flow/(1+c/100)**i;}
 return (pv+flow*(1+d/100)/((c-d)/100)/(1+c/100)**5-e)*1000/f;
}
