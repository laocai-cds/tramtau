/* Tổng kết năm: popup tổng hợp các tháng có số liệu, in/PDF và Word. Mở nhanh bằng địa chỉ …/#tongket */
(function(){
const XA=((document.title.match(/Đảng bộ xã (.+)$/)||[])[1]||'').trim(),SLUG=XA.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-');
const fm=n=>num(n),sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
/* tỷ lệ: 2 số lẻ, không làm tròn lên, trần 100% */
const pc=(p,d)=>d>0?(Math.floor(Math.min(1,p/d)*1e4+1e-7)/100).toFixed(2).replace('.',',')+'%':'–';
const full=r=>v(r,'due')>0&&v(r,'paidCount')>=v(r,'due');
const kOf=(y,m)=>y+'-'+String(m).padStart(2,'0');
const at=t=>{const d=new Date(t+7*36e5),p=n=>String(n).padStart(2,'0');return p(d.getUTCHours())+':'+p(d.getUTCMinutes())+' ngày '+p(d.getUTCDate())+'/'+p(d.getUTCMonth()+1)};

/* tháng 1 mặc định mở tổng kết năm trước; từ tháng 2 mở năm hiện tại */
const defYear=()=>{const d=new Date(),y=d.getFullYear();return d.getMonth()===0&&y>MONTH_Y0?y-1:y};
/* loadMonthTab bỏ qua tháng có số giống hệt số hiện tại (đề phòng script trả nhầm tab mặc định). Tổng kết không được sót tháng:
   thử đọc một tab không tồn tại, nếu script không trả nhầm thì nhận số của tab tháng đó. */
const readTab=async t=>{try{const d=await jsonp(sheetEndpoint()+'?action=read&tab='+encodeURIComponent(t),12000);return d&&d.ok&&Array.isArray(d.headers)&&Array.isArray(d.rows)?matchUnits(d.headers,d.rows):null}catch(_){return undefined}};
let probe=null;
async function loadM(k){
  if(await loadMonthTab(k))return;
  const X=await readTab(monthTab(k));if(!X)return;
  if(await(probe||(probe=readTab('Tab khong ton tai')))===null)extra[k]=X.next;else probe=null}
const extra={};
/* giờ đạt 100% (tab "Thu đầu tiên", xã nào có mới dùng) */
let ft=null;
async function loadFt(){if(ft)return;const m={};
  try{const d=await jsonp(sheetEndpoint()+'?action=read&tab='+encodeURIComponent('Thu đầu tiên'),12000);
    if(d&&d.ok&&Array.isArray(d.rows))d.rows.forEach(r=>{const k=String(r[0]||'').trim().slice(0,7),f=String(r[3]||'').trim();if(!/^\d{4}-\d{2}$/.test(k))return;
      const q=f.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})/),t=q?Date.UTC(+q[1],q[2]-1,+q[3],q[4]-7,+q[5],+q[6]):Date.parse(f);if(!isNaN(t))(m[k]||(m[k]={}))[nkey(r[1])]=t});ft=m}catch(_){}}
/* tính bằng chính applyView() và totals() của site, để đơn vị ẩn, đơn vị trùng, chi bộ con của trường… theo đúng quy tắc từng xã; xong trả lại như cũ */
function calc(R,k){const a=liveUnits,b=viewKey,c=window.SITECFG,had=k in msnap,old=msnap[k];window.SITECFG=null;
  try{if(k===curKey()){liveUnits=R;viewKey=null}else{msnap[k]={t:0,rows:R};viewKey=k}applyView();return{U:units.slice(),T:totals()}}
  finally{liveUnits=a;viewKey=b;if(had)msnap[k]=old;else delete msnap[k];try{applyView()}finally{window.SITECFG=c}}}
async function collect(y){
  const ck=curKey(),want=[];
  for(let m=1;m<=12;m++){const k=kOf(y,m);if(k<ck&&!msnap[k])want.push(k)}
  await Promise.all(want.map(loadM));
  await loadFt();
  const M=[];
  for(let m=1;m<=12;m++){const k=kOf(y,m);if(k>ck)break;
    const R=k===ck?(dataSrc==='sheet'&&!liveStale?liveUnits:null):(msnap[k]?msnap[k].rows:extra[k]||null);
    if(!R)continue;const C=calc(R,k);if(!C.T.paidCount)continue;
    const U=C.U.filter(r=>v(r,'due')>0||v(r,'paidCount')>0),x={m,k,U,due:C.T.due,pd:C.T.paidCount,money:C.T.paid,done:U.filter(full).length,cur:k===ck};
    /* đơn vị xong sớm nhất: chỉ nêu khi giờ ghi nhận phân biệt được một đơn vị */
    const T=U.filter(full).map(r=>({n:nm(r),t:(ft&&ft[k]||{})[nkey(nm(r))]})).filter(z=>z.t&&!isNaN(z.t)).sort((a,b)=>a.t-b.t);
    x.first=T.length&&(T.length===1||T[0].t<T[1].t)?T[0]:null;M.push(x)}
  const map=new Map();
  M.forEach(x=>{const seen={};x.U.forEach(r=>{const n0=nkey(nm(r)),key=n0+'#'+(seen[n0]=(seen[n0]||0)+1);let o=map.get(key);if(!o)map.set(key,o={name:nm(r),by:{},done:0,months:0,money:0,firsts:0});
    o.by[x.m]={p:v(r,'paidCount'),d:v(r,'due'),ok:full(r)};o.months++;if(full(r))o.done++;o.money+=v(r,'paid');if(x.first&&nkey(x.first.n)===n0)o.firsts++})});
  const units=[...map.values()].sort((a,b)=>(a.months-a.done)-(b.months-b.done)||b.done-a.done||b.firsts-a.firsts||a.name.localeCompare(b.name,'vi'));
  return{y,M,units,allDone:units.filter(o=>o.done===M.length),miss:units.filter(o=>o.done<o.months),money:sum(M,x=>x.money),over:M.filter(x=>x.U.some(r=>v(r,'paidCount')>v(r,'due')))}}

const span=D=>{const a=D.M.map(x=>x.m);return a.length===1?'tháng '+a[0]:a.length===a[a.length-1]-a[0]+1?'tháng '+a[0]+' đến tháng '+a[a.length-1]:'các tháng '+a.join(', ')};
const missTx=o=>Object.entries(o.by).filter(([,c])=>!c.ok).map(([m,c])=>'tháng '+m+' đạt '+c.p+'/'+c.d).join('; ');
const overTx=D=>D.over.length?'Số liệu gốc '+D.over.map(x=>'tháng '+x.m).join(', ')+' có đơn vị ghi số đã nộp nhiều hơn số phải nộp; số đếm giữ nguyên, tỷ lệ tính tối đa 100%.':'';
const diff=(a,b)=>a===b?'0':(b>a?'+':'−')+fm(Math.abs(b-a));

function view(D){
  const M=D.M,L=M[M.length-1],F=M[0],mx=Math.max(...M.map(x=>x.money));
  const card=(t,b,s)=>'<div><small>'+t+'</small><b>'+b+'</b><span>'+s+'</span></div>';
  const cell=c=>!c?'<td class="c mu">–</td>':'<td class="c '+(c.ok?'ok':'no')+'">'+(c.ok?'✓':c.p+'/'+c.d)+'</td>';
  const firsts=M.filter(x=>x.first);
  return '<div class="tk-k">'+card('Tổng tiền đã nộp',fm(D.money)+' ₫',span(D))+card('Hoàn thành mọi tháng',D.allDone.length+'/'+D.units.length,'đơn vị')+card('Tỷ lệ tháng '+L.m,pc(L.pd,L.due),fm(L.pd)+'/'+fm(L.due)+' đảng viên')+'</div>'
  +'<h4>Thu theo tháng</h4><div class="tk-b">'+M.map(x=>'<div><span>Tháng '+x.m+'</span><i><u style="width:'+(x.money/mx*100)+'%"></u></i><b>'+fm(x.money)+' ₫</b><small>'+fm(x.pd)+'/'+fm(x.due)+' đảng viên · '+x.done+'/'+x.U.length+' đơn vị hoàn thành'+(x.cur?' · đang trong kỳ':'')+'</small></div>').join('')+'</div>'
  +(M.length>1?'<h4>Tháng '+F.m+' so với tháng '+L.m+'</h4><div class="tk-s"><table><thead><tr><th>Chỉ tiêu</th><th>Tháng '+F.m+'</th><th>Tháng '+L.m+'</th><th>Chênh lệch</th></tr></thead><tbody>'
    +[['Đơn vị hoàn thành',F.done,L.done],['Đảng viên phải nộp',F.due,L.due],['Đảng viên đã nộp',F.pd,L.pd],['Tiền đã nộp (₫)',F.money,L.money]].map(r=>'<tr><td>'+r[0]+'</td><td class="c">'+fm(r[1])+'</td><td class="c">'+fm(r[2])+'</td><td class="c"><b>'+diff(r[1],r[2])+'</b></td></tr>').join('')+'</tbody></table></div>':'')
  +(firsts.length?'<h4>Về đích sớm nhất</h4>'+firsts.map(x=>'<p>Tháng '+x.m+': <b>'+esc(x.first.n)+'</b>, '+at(x.first.t)+'</p>').join(''):'')
  +'<h4>Kết quả từng đơn vị</h4><p>'+(D.miss.length?'Còn tháng chưa đủ 100%: '+D.miss.map(o=>'<b>'+esc(o.name)+'</b> ('+missTx(o)+')').join('; ')+'.':'Tất cả đơn vị đều đạt 100% ở mọi tháng có số liệu.')+'</p>'
  +'<div class="tk-s"><table class="tk-u"><thead><tr><th>Đơn vị</th>'+M.map(x=>'<th>T'+x.m+'</th>').join('')+'<th>Tiền đã nộp (₫)</th></tr></thead><tbody>'+D.units.map(o=>'<tr><td>'+esc(o.name)+'</td>'+M.map(x=>cell(o.by[x.m])).join('')+'<td class="n">'+fm(o.money)+'</td></tr>').join('')+'</tbody></table></div>'
  +'<p class="mu">✓ là 100% đảng viên phải nộp đã nộp. '+overTx(D)+'</p>'}

function doc(D){
  const M=D.M,L=M[M.length-1],F=M[0],d=new Date(),y=D.y,c=s=>'<td class="c">'+s+'</td>',n=s=>'<td class="n">'+s+'</td>',firsts=M.filter(x=>x.first);
  const css='@page{size:A4;margin:18mm 16mm}body{font:14px/1.5 "Times New Roman",Times,serif;color:#1a1a1a;background:#fff;margin:0 auto;padding:22px 30px;max-width:780px}.hd td{border:0;text-align:center;vertical-align:top;background:none!important;font-size:14px}.tt{text-align:center;margin:22px 0 10px}h1{font-size:18px;margin:0}h2{font-size:15px;margin:2px 0}h3{color:#8f1018;font-size:15px;margin:18px 0 6px}p{margin:0 0 8px;text-align:justify;text-indent:28px}p.cap{font-weight:700;text-indent:0;page-break-after:avoid}table{border-collapse:collapse;width:100%;font-size:13px;margin-bottom:10px}th{background:#8f1018;color:#fff;padding:5px 6px;border:1px solid #c9a0a3}td{border:1px solid #c9ccd2;padding:3px 7px}td.c{text-align:center}td.n{text-align:right}tr{page-break-inside:avoid}@media print{body{padding:0}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
  return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Tổng kết thu nộp đảng phí năm '+y+'</title><style>'+css+'</style></head><body>'
  +'<table class="hd"><tr><td><b>ĐẢNG BỘ XÃ '+XA.toUpperCase()+'</b><br>*</td><td><b><u>ĐẢNG CỘNG SẢN VIỆT NAM</u></b><br><i>'+XA+', ngày '+d.getDate()+' tháng '+(d.getMonth()+1)+' năm '+d.getFullYear()+'</i></td></tr></table>'
  +'<div class="tt"><h1>BÁO CÁO TỔNG KẾT</h1><h2>thu nộp đảng phí trên môi trường điện tử năm '+y+'</h2><i>(Số liệu '+span(D)+'/'+y+')</i></div>'
  +'<h3>I. KẾT QUẢ CHUNG</h3><p>Từ số liệu '+span(D)+'/'+y+', Đảng bộ xã '+XA+' có '+D.units.length+' đơn vị trực thuộc thu nộp đảng phí trên môi trường điện tử, tổng số tiền đã nộp <b>'+fm(D.money)+' đồng</b>. Có <b>'+D.allDone.length+'/'+D.units.length+' đơn vị</b> hoàn thành 100% ở tất cả các tháng có số liệu.</p>'
  +'<p>Tháng '+L.m+(L.cur?' (tính đến ngày '+d.getDate()+'/'+(d.getMonth()+1)+')':'')+' có '+fm(L.pd)+'/'+fm(L.due)+' đảng viên đã nộp, đạt <b>'+pc(L.pd,L.due)+'</b>; '+L.done+'/'+L.U.length+' đơn vị hoàn thành.'+(M.length>1?' So với tháng '+F.m+', số đơn vị hoàn thành '+(L.done===F.done?'giữ nguyên':(L.done>F.done?'tăng ':'giảm ')+Math.abs(L.done-F.done)+' đơn vị')+'; số tiền '+(L.money===F.money?'giữ nguyên':(L.money>F.money?'tăng ':'giảm ')+fm(Math.abs(L.money-F.money))+' đồng')+'.':'')+'</p>'
  +'<p class="cap">Bảng 1. Kết quả theo tháng</p><table><thead><tr><th>Tháng</th><th>Đảng viên phải nộp</th><th>Đảng viên đã nộp</th><th>Tỷ lệ</th><th>Đơn vị hoàn thành</th><th>Tiền đã nộp (đồng)</th></tr></thead><tbody>'+M.map(x=>'<tr>'+c(x.m)+c(fm(x.due))+c(fm(x.pd))+c(pc(x.pd,x.due))+c(x.done+'/'+x.U.length)+n(fm(x.money))+'</tr>').join('')+'<tr><td class="c" colspan="5"><b>Tổng cộng</b></td>'+n('<b>'+fm(D.money)+'</b>')+'</tr></tbody></table>'+(D.over.length?'<p><i>'+overTx(D)+'</i></p>':'')
  +'<h3>II. KẾT QUẢ TỪNG ĐƠN VỊ</h3>'+(firsts.length?'<p>Đơn vị hoàn thành sớm nhất: '+firsts.map(x=>'tháng '+x.m+' là <b>'+esc(x.first.n)+'</b> ('+at(x.first.t)+')').join('; ')+'.</p>':'')
  +'<p>'+(D.miss.length?'Đơn vị còn tháng chưa đạt 100%: '+D.miss.map(o=>'<b>'+esc(o.name)+'</b> ('+missTx(o)+' đảng viên)').join('; ')+'.':'Tất cả đơn vị đều đạt 100% ở mọi tháng có số liệu.')+'</p>'
  +'<p class="cap">Bảng 2. Kết quả từng đơn vị (đảng viên đã nộp/phải nộp)</p><table><thead><tr><th>Thứ tự</th><th>Đơn vị</th>'+M.map(x=>'<th>Tháng '+x.m+'</th>').join('')+'<th>Số tháng hoàn thành</th><th>Tiền đã nộp (đồng)</th></tr></thead><tbody>'+D.units.map((o,i)=>'<tr>'+c(i+1)+'<td>'+esc(o.name)+'</td>'+M.map(x=>{const z=o.by[x.m];return c(z?z.p+'/'+z.d:'–')}).join('')+c(o.done+'/'+o.months)+n(fm(o.money))+'</tr>').join('')+'</tbody></table>'
  +'</body></html>'}

const st=document.createElement('style');st.textContent=`
html body .tk-open{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;margin:8px 0 2px;padding:12px 14px;border:0;border-radius:10px;background:linear-gradient(90deg,#0b4f9c,#1976d2);color:#fff;text-align:left;cursor:pointer}
.tk-open b{display:block;font:700 1rem/1.35 var(--display);color:#fff}.tk-open small{font-size:13px;color:#e3f0ff!important}.tk-open em{flex:none;font:700 13px var(--body);background:#fff;color:#0b4f9c;border-radius:8px;padding:7px 13px}
.tk{position:fixed;inset:0;z-index:95;background:#0009;display:flex;align-items:center;justify-content:center;padding:16px}
.tk-box{background:#fff;border-radius:14px;width:min(920px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;overflow:hidden}
.tk-h{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;background:var(--lac-d);color:#fff}.tk-h h3{margin:0;font:700 1.15rem/1.3 var(--display);color:#fff}
.tk-h select{margin-left:auto;min-height:40px;border:0;border-radius:8px;padding:0 10px;background:#fff;color:var(--lac-d);font-weight:700}.tk-h button{flex:none;width:40px;height:40px;border:0;border-radius:50%;background:#ffffff26;color:#fff;font-size:20px;cursor:pointer}
.tk-c{overflow:auto;padding:18px;overscroll-behavior:contain}.tk-c h4{margin:24px 0 8px;font:700 1rem var(--display);color:var(--lac-d)}.tk-c p{margin:0 0 10px}.tk .mu{color:var(--muted);font-size:13px}
.tk-k{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.tk-k div{background:var(--mist);border-radius:10px;padding:12px 14px}.tk-k small,.tk-k span{display:block;font-size:13px;color:var(--muted)}.tk-k b{display:block;font:800 1.4rem/1.3 var(--display);color:var(--lac)}
.tk-b>div{display:grid;grid-template-columns:76px 1fr 120px;align-items:center;gap:2px 10px;margin-bottom:12px}.tk-b i{height:16px;background:var(--rule-2);border-radius:4px;overflow:hidden}.tk-b u{display:block;height:100%;background:var(--lac)}.tk-b b{text-align:right}.tk-b small{grid-column:2/4;color:var(--muted);font-size:13px}
.tk-s{overflow-x:auto}.tk table{border-collapse:collapse;width:100%;font-size:14px;min-width:0}.tk th{background:var(--lac-d);color:#fff;padding:8px;text-align:center;font-weight:600;position:static}.tk td{padding:7px 8px;border-bottom:1px solid var(--rule-2)}.tk td.c{text-align:center}.tk td.n{text-align:right;white-space:nowrap}.tk td.ok{color:var(--paddy);font-weight:700}.tk td.no{color:var(--amber);background:var(--amber-bg);font-weight:700}
.tk-f{flex:none;display:flex;gap:10px;justify-content:flex-end;padding:12px 18px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--rule)}.tk-f button{min-height:42px;padding:0 18px;border-radius:9px;border:1px solid var(--lac-d);font-weight:700;cursor:pointer;background:var(--lac-d);color:#fff}.tk-f button+button{background:#fff;color:var(--lac-d)}.tk-f button:disabled{opacity:.45}
@media(max-width:600px){.tk{padding:0}.tk-box{height:100dvh;max-height:none;border-radius:0}.tk-c{padding:14px}.tk-k{grid-template-columns:1fr 1fr}.tk-k div:first-child{grid-column:1/3}.tk-b>div{grid-template-columns:66px 1fr 104px}.tk table{font-size:13px}.tk td,.tk th{padding:7px 5px}.tk-f button{flex:1;padding:0 8px}}`;
document.head.appendChild(st);

let last=null;
async function open(){
  if(document.querySelector('.tk'))return;last=document.getElementById('reportBtn');
  const cy=new Date().getFullYear(),el=document.createElement('div');el.className='tk';
  el.innerHTML='<div class="tk-box" role="dialog" aria-modal="true" aria-labelledby="tkT"><div class="tk-h"><h3 id="tkT">Tổng kết thu nộp đảng phí</h3><select aria-label="Chọn năm">'+Array.from({length:Math.max(1,cy-MONTH_Y0+1)},(_,i)=>cy-i).map(z=>'<option value="'+z+'"'+(z===defYear()?' selected':'')+'>Năm '+z+'</option>').join('')+'</select><button type="button" aria-label="Đóng">×</button></div><div class="tk-c" tabindex="0"><p>Đang tải số liệu các tháng…</p></div><div class="tk-f"><button type="button" disabled>In / Lưu PDF</button><button type="button" disabled>Tải Word</button></div></div>';
  document.body.appendChild(el);const over=document.body.style.overflow;document.body.style.overflow='hidden';
  const close=()=>{el.remove();document.body.style.overflow=over;document.removeEventListener('keydown',key);if(location.hash==='#tongket')history.replaceState(null,'',location.pathname+location.search);if(last&&last.focus)last.focus()};
  const key=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',key);
  el.onclick=e=>{if(e.target===el)close()};const x=el.querySelector('.tk-h button');x.onclick=close;x.focus();
  const body=el.querySelector('.tk-c'),sel=el.querySelector('select'),[p,w]=el.querySelectorAll('.tk-f button');let run=0;
  const load=async()=>{const y=+sel.value,me=++run;p.disabled=w.disabled=true;body.innerHTML='<p>Đang tải số liệu các tháng…</p>';
  try{
    for(let i=0;i<30&&dataSrc==='loading';i++)await new Promise(r=>setTimeout(r,500));
    const D=await collect(y);if(me!==run)return;
    if(!D.M.length){body.innerHTML='<p>Chưa có số liệu năm '+y+' trên Google Sheet, hoặc chưa tải được. Chọn năm khác hoặc kiểm tra mạng rồi mở lại.</p>';return}
    body.innerHTML=view(D);
    p.disabled=w.disabled=false;
    w.onclick=()=>downloadFile('tong-ket-dang-phi-'+SLUG+'-'+y+'.doc','application/msword',doc(D));
    p.onclick=()=>{const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0';f.srcdoc=doc(D);f.onload=()=>{f.contentWindow.onafterprint=()=>f.remove();f.contentWindow.focus();f.contentWindow.print()};document.body.appendChild(f)};
    window.__tkDoc=()=>doc(D);
  }catch(e){body.innerHTML='<p>Không tải được số liệu. Đóng cửa sổ rồi mở lại.</p>'}};
  sel.onchange=load;load()}
/* nút trong cửa sổ "Tạo báo cáo" (openReportDialog gọi) */
window.tkAddBtn=d=>{const b=document.createElement('button');b.type='button';b.className='tk-open';b.innerHTML='<span><b>Tổng kết năm '+defYear()+'</b><small>Kết quả từng tháng, từng đơn vị</small></span><em>Xem</em>';
  b.onclick=()=>{d.remove();open()};d.querySelector('.rptclose').before(b)};
if(location.hash==='#tongket')setTimeout(open,300);
addEventListener('hashchange',()=>{if(location.hash==='#tongket')open()});
})();
