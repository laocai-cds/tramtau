/* Tổng kết năm: popup tổng hợp các tháng có số liệu, in/PDF và Word. Mở nhanh bằng địa chỉ …/#tongket */
(function(){
const XA=((document.title.match(/Đảng bộ xã (.+)$/)||[])[1]||'').trim(),SLUG=XA.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-');
/* Púng Luông chỉ có chi bộ trực thuộc */
const DV=XA==='Púng Luông'?'chi bộ':'đảng bộ, chi bộ';
const fm=n=>num(n),sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
/* tỷ lệ: 2 số lẻ, làm tròn; chưa đủ thì không hiện 100% */
const pc=(p,d)=>d>0?(p>=d?100:Math.min(9999,Math.round(p/d*1e4+1e-7))/100).toFixed(2).replace('.',',')+'%':'–';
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
/* xã xếp hạng theo thời gian (Trạm Tấu, Lương Thịnh): site có rankTime() và cần nạp giờ trước khi tính */
const BYT=typeof rankTime==='function'&&typeof ftLoad==='function';
async function loadFt(){if(BYT&&!ftMap)await ftLoad();if(ft)return;const m={};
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
  M.forEach(x=>{const seen={};x.U.forEach(r=>{const n0=nkey(nm(r)),key=n0+'#'+(seen[n0]=(seen[n0]||0)+1);let o=map.get(key);if(!o)map.set(key,o={name:nm(r),by:{},done:0,months:0,money:0,firsts:0,tt:0,tn:0});
    o.by[x.m]={p:v(r,'paidCount'),d:v(r,'due'),ok:full(r)};o.months++;if(full(r))o.done++;o.money+=v(r,'paid');const t0=(ft&&ft[x.k]||{})[n0];if(full(r)&&t0){o.tt+=t0-Date.UTC(+x.k.slice(0,4),x.m-1,1,-7);o.tn++}if(x.first&&nkey(x.first.n)===n0)o.firsts++})});
  const units=[...map.values()].sort((a,b)=>(a.months-a.done)-(b.months-b.done)||b.done-a.done||(BYT&&a.tn&&b.tn?a.tt/a.tn-b.tt/b.tn:0)||b.firsts-a.firsts||a.name.localeCompare(b.name,'vi'));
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

/* ===== Mẫu báo cáo (thể thức theo Hướng dẫn 05-HD/VPTW ngày 27/5/2026) ===== */
/* Tinos: phông cùng độ rộng Times New Roman, cho máy không có Times (Android) */
const CSS='@import url("https://fonts.googleapis.com/css2?family=Tinos:ital,wght@0,400;0,700;1,400&display=swap");@page{size:A4;margin:20mm 15mm 20mm 30mm;@top-center{content:counter(page);font:14pt "Times New Roman",Tinos,Times,serif}}@page:first{@top-center{content:none}}p.dot{text-align:left}p.keep{page-break-after:avoid;break-after:avoid}table.x.sg{break-inside:avoid;break-before:avoid;page-break-before:avoid;margin-top:16pt}body{font:14pt/20pt "Times New Roman",Tinos,Times,serif;color:#000;background:#fff;margin:0 auto;padding:24px;max-width:165mm}p{margin:6pt 0;text-align:justify;text-indent:10mm;mso-line-height-rule:exactly}h3{font-size:14pt;margin:12pt 0 6pt;text-indent:10mm;page-break-after:avoid}p.cap{font-weight:700;text-indent:0;text-align:center;margin:10pt 0 4pt;page-break-after:avoid}p.it{font-style:italic}table{border-collapse:collapse;width:100%;font-size:12pt;line-height:15pt;margin:0 0 8pt}th{background:#ececec;color:#000;padding:4pt;border:1px solid #000;text-align:center;font-weight:700}td{border:1px solid #000;padding:3pt 5pt}td.c{text-align:center}td.n{text-align:right;white-space:nowrap}tr{page-break-inside:avoid}thead{display:table-header-group}table.x{margin:0}table.x td{border:0;padding:0;vertical-align:top;text-align:center;font-size:14pt;line-height:19pt}table.x td.l{text-align:left;font-size:12pt;line-height:16pt}table.ky{width:auto;margin:0 auto;border:1.5pt solid #1b7f3b}table.x table.ky td{border:0;padding:5pt 8pt;vertical-align:middle;color:#14602c}table.x table.ky td.tick{font-size:24pt;line-height:26pt;padding-right:0;font-family:"Segoe UI Symbol","DejaVu Sans",sans-serif}table.x table.ky td.kt{text-align:left;font-size:11pt;line-height:15pt;white-space:nowrap}.tt{text-align:center;margin:20pt 0 12pt}.tt b{display:block}@media print{body{padding:0;max-width:none}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
const p2=n=>String(n).padStart(2,'0');
/* ngày dưới 10, tháng dưới 3 thêm số 0; báo cáo kỳ đã qua lấy ngày cuối kỳ */
const dateTx=d=>'ngày '+p2(d.getDate())+' tháng '+(d.getMonth()<2?'0':'')+(d.getMonth()+1)+' năm '+d.getFullYear();
const td=(s,k)=>'<td'+(k?' class="'+k+'"':'')+'>'+s+'</td>';
const tbl=(h,rows)=>'<table><thead><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.join('')+'</tr>').join('')+'</tbody></table>';
const P=s=>'<p>'+s+'</p>',B=s=>'<b>'+s+'</b>',names=a=>a.map(x=>esc(x)).join('; ');
const stamp=()=>{const d=new Date();return p2(d.getHours())+':'+p2(d.getMinutes())+':'+p2(d.getSeconds())+' '+p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear()};
const page=(title,date,name,sub,body)=>'<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>'+title+'</title><style>'+CSS+'</style></head><body>'
  +'<table class="x"><tr><td style="width:43%;white-space:nowrap">ĐẢNG BỘ TỈNH LÀO CAI<br><b>ĐẢNG ỦY XÃ '+XA.toUpperCase()+'</b><br>*</td><td style="white-space:nowrap"><b style="font-size:15pt;border-bottom:1px solid #000">ĐẢNG CỘNG SẢN VIỆT NAM</b><br><br><i>'+XA+', '+dateTx(date)+'</i></td></tr></table>'
  +'<div class="tt"><b style="font-size:16pt">'+name+'</b><b>'+sub+'</b>-----</div>'+body
  +'<table class="x sg"><tr><td class="l" style="width:48%"><u style="font-size:14pt">Nơi nhận:</u><br>- Thường trực Đảng ủy xã (để báo cáo);<br>- Các '+DV+' trực thuộc;<br>- Lưu Văn phòng Đảng ủy.</td><td><table class="ky" align="center"><tr><td class="tick">✔</td><td class="kt"><b>BÁO CÁO TẠO TỰ ĐỘNG</b><br>Ký bởi: <b>HỆ THỐNG TỰ ĐỘNG</b><br>Ngày ký: '+stamp()+'</td></tr></table></td></tr></table></body></html>';

async function getMonth(k){const ck=curKey();if(k!==ck&&!msnap[k])await loadM(k);
  const R=k===ck?(liveStale?null:liveUnits):(msnap[k]?msnap[k].rows:extra[k]||null);if(!R)return null;
  const C=calc(R,k),U=C.U.filter(r=>v(r,'due')>0||v(r,'paidCount')>0),T=C.T,t=r=>{const z=(ft&&ft[k]||{})[nkey(nm(r))];return full(r)&&z&&!isNaN(z)?z:0};
  const done=U.filter(full),W=done.filter(t).sort((a,b)=>t(a)-t(b));
  return{k,U,T,done,miss:U.filter(r=>!full(r)),t,first:W.length&&(W.length===1||t(W[0])<t(W[1]))?W[0]:null,moved:sum(U,r=>v(r,'moved'))}}
const lack=r=>Math.max(0,v(r,'due')-v(r,'paidCount'));
/* vướng ở khâu nào, chỉ nói theo số liệu */
const stuck=r=>[['noRecord','chưa có hồ sơ'],['pending','hồ sơ chưa duyệt'],['approved','đã duyệt nhưng chưa nộp']].filter(([f])=>v(r,f)>0).map(([f,s])=>v(r,f)+' '+s).join(', ');

async function monthDoc(k){
  const y=+k.slice(0,4),m=+k.slice(5),now=new Date(),cur=k===curKey(),pm=new Date(y,m-2,1),nx=new Date(y,m,1);
  await loadFt();const A=await getMonth(k);if(!A||!A.U.length)return null;
  let Q=await getMonth(mkey(pm));if(Q&&!Q.T.paidCount)Q=null;
  const T=A.T,N=A.U.length,kt='tháng '+m+'/'+y,pt=Q?'tháng '+(pm.getMonth()+1)+'/'+pm.getFullYear():'',date=cur?now:new Date(y,m,0),miss=A.miss.slice().sort((a,b)=>lack(b)-lack(a)),lacks=sum(miss,lack),S=f=>sum(miss,r=>v(r,f)),over=A.U.filter(r=>v(r,'paidCount')>v(r,'due'));
  const line=(t,f,pctRow)=>{const a=pctRow?pc(T.paidCount,T.due):fm(f(A)),b=Q?(pctRow?pc(Q.T.paidCount,Q.T.due):fm(f(Q))):'';
    return Q?[t,b,a,pctRow?'':diff(f(Q),f(A))]:[t,a]};
  const R=[line('Đơn vị trực thuộc',x=>x.U.length),line('Đơn vị hoàn thành 100%',x=>x.done.length),line('Tổng số đảng viên',x=>x.T.members),line('Đảng viên được miễn, giảm',x=>x.T.exempt),line('Đảng viên phải nộp',x=>x.T.due),line('Đảng viên đã nộp',x=>x.T.paidCount),line('Tỷ lệ đảng viên đã nộp',null,1),line('Hồ sơ chưa duyệt',x=>x.T.pending),line('Đảng viên đã duyệt, chưa nộp',x=>x.T.approved),line('Đảng viên chưa có hồ sơ',x=>x.T.noRecord),line('Tiền theo hồ sơ kê khai (đồng)',x=>x.T.declared),line('Tiền đã nộp (đồng)',x=>x.T.paid)];
  const ud=(n,o,s)=>n===o?'bằng '+pt:(n>o?'tăng ':'giảm ')+fm(Math.abs(n-o))+s;
  let h='<h3>I. KẾT QUẢ CHUNG</h3>'
  +P('Đảng bộ xã '+XA+' có '+N+' '+DV+' trực thuộc với '+fm(T.members)+' đảng viên. Trừ '+fm(T.exempt)+' đảng viên được miễn, giảm'+(A.moved&&T.members-T.exempt-A.moved===T.due?' và '+fm(A.moved)+' đảng viên đã chuyển sinh hoạt đảng tạm thời':'')+', số đảng viên phải nộp đảng phí '+kt+' là '+B(fm(T.due))+' đồng chí.')
  +P((cur?'Tính đến '+dateTx(now):'Trong '+kt)+', có '+B(fm(T.paidCount)+'/'+fm(T.due))+' đảng viên đã nộp đảng phí trên môi trường điện tử, đạt '+B(pc(T.paidCount,T.due))+'; '+B(A.done.length+'/'+N)+' đơn vị hoàn thành 100%. Số tiền đã nộp là '+B(fm(T.paid)+' đồng')+(T.declared>T.paid?', còn '+fm(T.declared-T.paid)+' đồng theo hồ sơ kê khai chưa nộp':', bằng số tiền theo hồ sơ kê khai')+'.')
  +(Q?P('So với '+pt+': số đơn vị hoàn thành '+ud(A.done.length,Q.done.length,' đơn vị')+'; số đảng viên đã nộp '+ud(T.paidCount,Q.T.paidCount,' đồng chí')+'; số tiền đã nộp '+ud(T.paid,Q.T.paid,' đồng')+'.'):'')
  +'<p class="cap">Bảng 1. Các chỉ tiêu chính</p>'+tbl(['Thứ tự','Chỉ tiêu'].concat(Q?['Tháng '+(pm.getMonth()+1),'Tháng '+m,'Chênh lệch']:['Tháng '+m]),R.map((r,i)=>[td(i+1,'c'),td(r[0])].concat(r.slice(1).map(x=>td(x,'n')))));
  const hasT=A.U.some(A.t),SD=sum(A.U,r=>v(r,'due')),SP=sum(A.U,r=>v(r,'paidCount')),SM=sum(A.U,r=>v(r,'paid'));
  h+='<h3>II. KẾT QUẢ TỪNG ĐƠN VỊ</h3><p class="cap">Bảng 2. Kết quả thu nộp đảng phí '+kt+' của các đơn vị</p>'
  +tbl(['Thứ tự','Đơn vị','Phải nộp','Đã nộp','Tỷ lệ','Tiền đã nộp (đồng)'].concat(hasT?['Hoàn thành 100%']:[]),A.U.map((r,i)=>{const t=A.t(r);return[td(i+1,'c'),td(esc(nm(r))),td(fm(v(r,'due')),'c'),td(fm(v(r,'paidCount')),'c'),td(pc(v(r,'paidCount'),v(r,'due')),'c'),td(fm(v(r,'paid')),'n')].concat(hasT?[td(t?at(t).replace(' ngày ',' '):'','c')]:[])}).concat([['<td class="c" colspan="2"><b>Tổng cộng</b></td>',td(B(fm(T.due)),'c'),td(B(fm(T.paidCount)),'c'),td(B(pc(T.paidCount,T.due)),'c'),td(B(fm(T.paid)),'n')].concat(hasT?[td('')]:[])]))
  +(BYT&&hasT?'<p class="it">Đơn vị xếp theo tỷ lệ; cùng tỷ lệ thì đơn vị hoàn thành sớm hơn xếp trước.</p>':'')
  +(SD!==T.due||SP!==T.paidCount||SM!==T.paid?'<p class="it">Dòng tổng cộng tính trên toàn Đảng bộ xã, gồm cả đơn vị không nêu riêng trong bảng.</p>':'');
  /* nhóm về đích sớm: tối đa 3 đơn vị, không cắt ngang nhóm cùng giờ */
  const W=A.done.filter(A.t).sort((a,b)=>A.t(a)-A.t(b));let fast=W.slice(0,3);if(W.length>3&&A.t(W[2])===A.t(W[3]))fast=W.filter(r=>A.t(r)<A.t(W[2]));const same=W.length>1&&A.t(W[0])===A.t(W[W.length-1]);
  const big=A.done.slice().sort((a,b)=>v(b,'due')-v(a,'due')).slice(0,3);
  h+='<h3>III. BIỂU DƯƠNG</h3>'+(A.done.length?P((miss.length?'Biểu dương '+A.done.length+' đơn vị':'Biểu dương toàn bộ '+N+' đơn vị')+' đã hoàn thành 100% trong '+kt+'.'+(A.first?' Đơn vị hoàn thành sớm nhất là '+B(esc(nm(A.first)))+' ('+at(A.first&&A.t(A.first))+').':''))
    +(BYT&&W.length?(same?P(W.length+' đơn vị cùng được ghi nhận hoàn thành lúc '+at(A.t(W[0]))+'.'):fast.length>1?P('Các đơn vị hoàn thành sớm nhất, theo thứ tự thời gian: '+fast.map(r=>B(esc(nm(r)))+' ('+at(A.t(r))+')').join('; ')+'.'):''):A.done.length>3?P('Các đơn vị đông đảng viên mà vẫn hoàn thành 100%: '+big.map(r=>B(esc(nm(r)))+' ('+fm(v(r,'due'))+' đảng viên phải nộp)').join('; ')+'.'):''):P('Chưa có đơn vị hoàn thành 100% trong '+kt+'.'));
  h+='<h3>IV. TỒN TẠI, NGUYÊN NHÂN</h3>';
  if(miss.length){const s=[[S('noRecord'),'chưa có hồ sơ kê khai'],[S('pending'),'có hồ sơ chưa được duyệt'],[S('approved'),'đã được duyệt hồ sơ nhưng chưa nộp']].filter(x=>x[0]>0);
    h+=P('Còn '+B(miss.length+' đơn vị')+' chưa hoàn thành 100%, với '+B(fm(lacks)+' đảng viên')+' chưa nộp.')
    +'<p class="cap">Bảng 3. Các đơn vị chưa hoàn thành</p>'+tbl(['Thứ tự','Đơn vị','Đã nộp/ phải nộp','Tỷ lệ','Còn thiếu','Khâu còn vướng theo số liệu'],miss.map((r,i)=>[td(i+1,'c'),td(esc(nm(r))),td(v(r,'paidCount')+'/'+v(r,'due'),'c'),td(pc(v(r,'paidCount'),v(r,'due')),'c'),td(lack(r),'c'),td(stuck(r)||'Chưa thể hiện trên số liệu')]))
    +P(s.length?'Theo số liệu, tại các đơn vị này có '+s.map(x=>fm(x[0])+' đảng viên '+x[1]).join('; ')+'.':'Số liệu chưa thể hiện khâu còn vướng, cần đơn vị báo cáo cụ thể.')
    +'<p class="dot">Nguyên nhân (do đơn vị báo cáo): …………………………………………</p>'}
  else h+=P('Không còn đơn vị chưa hoàn thành trong '+kt+'.');
  if(over.length)h+=P('Về số liệu: '+over.length+' đơn vị có số đảng viên đã nộp nhiều hơn số phải nộp, cần đối chiếu lại danh sách đảng viên: '+over.map(r=>esc(nm(r))+' ('+v(r,'paidCount')+'/'+v(r,'due')+')').join('; ')+'. Tỷ lệ trong báo cáo tính tối đa 100%.');
  const J=[];
  if(miss.length){J.push('Các đơn vị nêu tại Bảng 3 '+(cur?'hoàn thành phần còn lại của ':'rà soát, thu bổ sung phần còn lại của ')+kt+'; bí thư cấp ủy trực tiếp chỉ đạo và báo cáo kết quả về Đảng ủy xã.');
    if(S('noRecord'))J.push('Hướng dẫn '+fm(S('noRecord'))+' đảng viên chưa có hồ sơ thực hiện kê khai trên môi trường điện tử.');
    if(S('pending'))J.push('Duyệt '+fm(S('pending'))+' hồ sơ đang chờ.');
    if(S('approved'))J.push('Nhắc '+fm(S('approved'))+' đảng viên đã được duyệt hồ sơ nộp đảng phí.')}
  J.push('Các '+DV+' trực thuộc tổ chức thu nộp đảng phí tháng '+(nx.getMonth()+1)+'/'+nx.getFullYear()+' ngay từ đầu tháng'+(miss.length?'':', giữ kết quả 100% đơn vị hoàn thành')+'.');
  if(over.length)J.push('Các đơn vị có số liệu chênh lệch rà soát, cập nhật danh sách đảng viên, diện miễn, giảm và chuyển sinh hoạt đảng tạm thời.');
  h+='<h3>V. NHIỆM VỤ THỜI GIAN TỚI</h3>'+J.map((s,i)=>'<p'+(i===J.length-1?' class="keep"':'')+'>'+(i+1)+'. '+s+'</p>').join('');
  return page('Báo cáo thu nộp đảng phí '+kt,date,'BÁO CÁO','kết quả thu nộp đảng phí trên môi trường điện tử '+kt,h)}

function doc(D){
  const M=D.M,L=M[M.length-1],F=M[0],y=D.y,now=new Date(),past=y<now.getFullYear(),firsts=M.filter(x=>x.first),N=D.units.length;
  const best=M.slice().sort((a,b)=>b.money-a.money)[0],allM=M.filter(x=>x.done===x.U.length),end=past?12:now.getMonth()+1,no=[];for(let m=1;m<=end;m++)if(!M.some(x=>x.m===m))no.push(m);
  const noTx=no.length?(no.length>1&&no[no.length-1]-no[0]+1===no.length?'từ tháng '+no[0]+' đến tháng '+no[no.length-1]:'tháng '+no.join(', ')):'';
  const ud=(n,o,s)=>n===o?'không đổi':(n>o?'tăng ':'giảm ')+fm(Math.abs(n-o))+s;
  let h='<h3>I. KẾT QUẢ CHUNG</h3>'
  +P('Theo số liệu '+span(D)+'/'+y+', Đảng bộ xã '+XA+' có '+N+' '+DV+' trực thuộc thu nộp đảng phí trên môi trường điện tử, tổng số tiền đã nộp '+B(fm(D.money)+' đồng')+(M.length>1?'; cao nhất là tháng '+best.m+' với '+fm(best.money)+' đồng':'')+'. Có '+B(D.allDone.length+'/'+N+' đơn vị')+' hoàn thành 100% ở tất cả các tháng có số liệu.')
  +P('Tháng '+L.m+(L.cur?' (tính đến '+dateTx(now)+')':'')+' có '+fm(L.pd)+'/'+fm(L.due)+' đảng viên đã nộp, đạt '+B(pc(L.pd,L.due))+'; '+L.done+'/'+L.U.length+' đơn vị hoàn thành.'+(M.length>1?' So với tháng '+F.m+': số đơn vị hoàn thành '+ud(L.done,F.done,' đơn vị')+'; số tiền đã nộp '+ud(L.money,F.money,' đồng')+'.':''))
  +'<p class="cap">Bảng 1. Kết quả theo tháng</p>'+tbl(['Tháng','Đảng viên phải nộp','Đảng viên đã nộp','Tỷ lệ','Đơn vị hoàn thành','Tiền đã nộp (đồng)'],M.map(x=>[td(x.m,'c'),td(fm(x.due),'c'),td(fm(x.pd),'c'),td(pc(x.pd,x.due),'c'),td(x.done+'/'+x.U.length,'c'),td(fm(x.money),'n')]).concat([['<td class="c" colspan="5"><b>Tổng cộng</b></td>',td(B(fm(D.money)),'n')]]))
  +(noTx?'<p class="it">Hệ thống chưa có số liệu '+noTx+'/'+y+' nên báo cáo không gồm các tháng này.</p>':'')
  +'<h3>II. KẾT QUẢ TỪNG ĐƠN VỊ</h3><p class="cap">Bảng 2. Đảng viên đã nộp/phải nộp của từng đơn vị</p>'
  +tbl(['Thứ tự','Đơn vị'].concat(M.map(x=>'Tháng '+x.m),['Số tháng hoàn thành','Tiền đã nộp (đồng)']),D.units.map((o,i)=>[td(i+1,'c'),td(esc(o.name))].concat(M.map(x=>{const z=o.by[x.m];return td(z?z.p+'/'+z.d:'–','c')}),[td(o.done+'/'+o.months,'c'),td(fm(o.money),'n')])))
  +'<h3>III. ĐÁNH GIÁ</h3>'+P(B('1. Kết quả nổi bật'))
  +P((allM.length?'Có '+allM.length+'/'+M.length+' tháng toàn bộ đơn vị hoàn thành 100% (tháng '+allM.map(x=>x.m).join(', ')+'). ':'')+(D.allDone.length===N?'Toàn bộ '+N+' đơn vị':D.allDone.length+' đơn vị')+' hoàn thành 100% ở mọi tháng có số liệu.')
  +(firsts.length?P('Đơn vị hoàn thành sớm nhất: '+firsts.map(x=>'tháng '+x.m+' là '+B(esc(x.first.n))+' ('+at(x.first.t)+')').join('; ')+'.'):'')
  +P(B('2. Tồn tại, hạn chế'))
  +P(D.miss.length?'Còn '+D.miss.length+' đơn vị có tháng chưa đạt 100%: '+D.miss.map(o=>B(esc(o.name))+' ('+missTx(o)+' đảng viên)').join('; ')+'.':'Không có đơn vị nào chưa hoàn thành ở các tháng có số liệu.')
  +(D.over.length?P(overTx(D)):'')
  +(D.miss.length?'<p class="dot">Nguyên nhân (do đơn vị báo cáo): …………………………………………</p>':'')
  +'<h3>IV. NHIỆM VỤ NĂM '+(y+1)+'</h3>';
  const J=['Các '+DV+' trực thuộc duy trì thu nộp đảng phí trên môi trường điện tử, hoàn thành trong tháng, phấn đấu 100% đơn vị hoàn thành ở tất cả các tháng.'];
  if(D.miss.length)J.push('Các đơn vị còn tháng chưa đạt 100% rà soát nguyên nhân, thu bổ sung phần còn thiếu; bí thư cấp ủy trực tiếp chỉ đạo.');
  if(D.over.length)J.push('Rà soát, cập nhật danh sách đảng viên, diện miễn, giảm và chuyển sinh hoạt đảng tạm thời để số phải nộp khớp với số đã nộp.');
  J.push('Đồng bộ số liệu đủ 12 tháng để theo dõi và so sánh trong cả năm.');
  h+=J.map((s,i)=>'<p'+(i===J.length-1?' class="keep"':'')+'>'+(i+1)+'. '+s+'</p>').join('');
  return page('Báo cáo tổng kết thu nộp đảng phí năm '+y,past?new Date(y,11,31):now,'BÁO CÁO','tổng kết thu nộp đảng phí trên môi trường điện tử năm '+y,h)}
/* cửa sổ "Tạo báo cáo" gọi hai hàm này; trả về null thì dùng mẫu cũ */
window.tkMonthDoc=k=>monthDoc(k);
window.tkYearDoc=async y=>{const D=await collect(+y);return D.M.length?doc(D):null};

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
    p.onclick=()=>{const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0';f.srcdoc=doc(D);f.onload=async()=>{const W=f.contentWindow;try{await Promise.race([W.document.fonts.ready,new Promise(r=>setTimeout(r,4000))])}catch(_){}W.onafterprint=()=>f.remove();W.focus();W.print()};document.body.appendChild(f)};
    window.__tkDoc=()=>doc(D);
  }catch(e){body.innerHTML='<p>Không tải được số liệu. Đóng cửa sổ rồi mở lại.</p>'}};
  sel.onchange=load;load()}
/* nút trong cửa sổ "Tạo báo cáo" (openReportDialog gọi) */
window.tkAddBtn=d=>{const b=document.createElement('button');b.type='button';b.className='tk-open';b.innerHTML='<span><b>Tổng kết năm '+defYear()+'</b><small>Kết quả từng tháng, từng đơn vị</small></span><em>Xem</em>';
  b.onclick=()=>{d.remove();open()};d.querySelector('.rptclose').before(b)};
if(location.hash==='#tongket')setTimeout(open,300);
addEventListener('hashchange',()=>{if(location.hash==='#tongket')open()});
})();
