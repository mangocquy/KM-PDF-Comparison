/* PDF feng shui — tra cứu phong thủy xây dựng: Bát Trạch, hạn làm nhà, Lỗ Ban, ngũ hành nạp âm. */
(function () {
'use strict';
/* ---------------- Dữ liệu ---------------- */
const CAN=['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
const CHI=['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
const chiOf=y=>((y-4)%12+12)%12;
const sixtyOf=y=>((y-4)%60+60)%60;

const KUA_INFO={1:'Khảm',2:'Khôn',3:'Chấn',4:'Tốn',6:'Càn',7:'Đoài',8:'Cấn',9:'Ly'};
const TRI_DIR={'Khảm':{a:0,d:'Bắc'},'Cấn':{a:45,d:'Đông Bắc'},'Chấn':{a:90,d:'Đông'},'Tốn':{a:135,d:'Đông Nam'},
  'Ly':{a:180,d:'Nam'},'Khôn':{a:225,d:'Tây Nam'},'Đoài':{a:270,d:'Tây'},'Càn':{a:315,d:'Tây Bắc'}};
const GROUP_DIRS={dong:'Bắc, Nam, Đông, Đông Nam',tay:'Tây, Tây Bắc, Tây Nam, Đông Bắc'};
/* Thứ tự 8 sao: SK, TY, DN, PV, TM, NQ, LS, HH */
const BT_ORDER=['SK','TY','DN','PV','TM','NQ','LS','HH'];
const BT_NAME={SK:'Sinh Khí',TY:'Thiên Y',DN:'Diên Niên',PV:'Phục Vị',TM:'Tuyệt Mệnh',NQ:'Ngũ Quỷ',LS:'Lục Sát',HH:'Họa Hại'};
const GOOD_KEYS=['SK','TY','DN','PV'];
const BT={
  1:['Tốn','Chấn','Ly','Khảm','Khôn','Cấn','Càn','Đoài'],
  2:['Cấn','Đoài','Càn','Khôn','Khảm','Tốn','Ly','Chấn'],
  3:['Ly','Khảm','Tốn','Chấn','Đoài','Càn','Cấn','Khôn'],
  4:['Khảm','Ly','Chấn','Tốn','Cấn','Khôn','Đoài','Càn'],
  6:['Đoài','Cấn','Khôn','Càn','Ly','Chấn','Khảm','Tốn'],
  7:['Càn','Khôn','Cấn','Đoài','Chấn','Ly','Tốn','Khảm'],
  8:['Khôn','Càn','Đoài','Cấn','Tốn','Khảm','Chấn','Ly'],
  9:['Chấn','Tốn','Khảm','Ly','Càn','Đoài','Khôn','Cấn']
};
/* Tam Tai: chi năm sinh -> 3 chi năm gặp hạn */
const TAM_TAI={8:[2,3,4],0:[2,3,4],4:[2,3,4],2:[8,9,10],6:[8,9,10],10:[8,9,10],11:[5,6,7],3:[5,6,7],7:[5,6,7],5:[11,0,1],9:[11,0,1],1:[11,0,1]};
const KIM_LAU={1:'Thân',3:'Thê',6:'Tử',8:'Súc'};
const HOANG_OC=['Nhất Cát','Nhì Nghi','Tam Địa Sát','Tứ Tấn Tài','Ngũ Thọ Tử','Lục Hoang Ốc'];

const NAP=[['Hải Trung Kim','Kim'],['Lô Trung Hỏa','Hỏa'],['Đại Lâm Mộc','Mộc'],['Lộ Bàng Thổ','Thổ'],['Kiếm Phong Kim','Kim'],['Sơn Đầu Hỏa','Hỏa'],['Giản Hạ Thủy','Thủy'],['Thành Đầu Thổ','Thổ'],['Bạch Lạp Kim','Kim'],['Dương Liễu Mộc','Mộc'],['Tuyền Trung Thủy','Thủy'],['Ốc Thượng Thổ','Thổ'],['Tích Lịch Hỏa','Hỏa'],['Tùng Bách Mộc','Mộc'],['Trường Lưu Thủy','Thủy'],['Sa Trung Kim','Kim'],['Sơn Hạ Hỏa','Hỏa'],['Bình Địa Mộc','Mộc'],['Bích Thượng Thổ','Thổ'],['Kim Bạch Kim','Kim'],['Phú Đăng Hỏa','Hỏa'],['Thiên Hà Thủy','Thủy'],['Đại Dịch Thổ','Thổ'],['Thoa Xuyến Kim','Kim'],['Tang Đố Mộc','Mộc'],['Đại Khê Thủy','Thủy'],['Sa Trung Thổ','Thổ'],['Thiên Thượng Hỏa','Hỏa'],['Thạch Lựu Mộc','Mộc'],['Đại Hải Thủy','Thủy']];
const GEN={'Thủy':'Mộc','Mộc':'Hỏa','Hỏa':'Thổ','Thổ':'Kim','Kim':'Thủy'};
const KHAC={'Kim':'Mộc','Mộc':'Thổ','Thổ':'Thủy','Thủy':'Hỏa','Hỏa':'Kim'};
const PAL={
  'Kim':[['#f4f1ea','Trắng ngà'],['#b8bcc2','Xám bạc'],['#b08d57','Vàng đồng']],
  'Mộc':[['#5b7f4a','Xanh lá'],['#8b5e3c','Nâu gỗ'],['#2e7d6b','Xanh ngọc']],
  'Thủy':[['#1f3a5f','Xanh navy'],['#2b2d33','Đen than'],['#3e6e9a','Xanh dương']],
  'Hỏa':[['#b23a3a','Đỏ'],['#d9733b','Cam đất'],['#c46a5a','Hồng đất']],
  'Thổ':[['#c9a66b','Vàng đất'],['#d8c8a8','Be'],['#7a5c40','Nâu đất']]
};

const CHECK=[
 {g:'Thế đất',t:'Thế đất khuyết góc hoặc thóp hậu',p:8,h:'Bù góc bằng tường, mảng xây hoặc cây xanh; hạn chế khoét lõm ở phía sau nhà.'},
 {g:'Thế đất',t:'Đường đâm thẳng vào cửa chính (Thương sát)',p:10,h:'Dùng bình phong, tường chắn, hàng cây hoặc cổng ngắn để đổi hướng đường đâm.'},
 {g:'Thế đất',t:'Cột điện hoặc góc nhọn đối diện cửa chính',p:5,h:'Trồng cây hoặc đặt bình phong che; bo góc nếu là góc công trình.'},
 {g:'Cửa chính',t:'Cửa chính thông thẳng với cửa hậu hoặc cửa sổ lớn (Xuyên tâm)',p:10,h:'Đặt bình phong hoặc tủ ở lối vào; dùng cửa hậu kính mờ hoặc trồng cây trong sân.'},
 {g:'Bếp',t:'Bếp đặt ở cung xấu so với mệnh gia chủ',p:10,h:'Đổi vị trí bếp nếu được; nếu không, cải thiện thông gió và tránh bố trí bếp trực diện cửa.'},
 {g:'Bếp',t:'Bồn rửa và bếp sát nhau hoặc đối diện (Thủy khắc Hỏa)',p:5,h:'Tách bằng quầy hoặc vách ngăn; giữ một khoảng mặt bếp giữa hai thiết bị.'},
 {g:'Bếp',t:'Bếp nằm dưới khu WC tầng trên',p:5,h:'Chống thấm sàn WC kỹ; bố trí ống thoát và quạt hút.'},
 {g:'Bếp',t:'Bếp đặt dưới xà ngang (dầm lớn)',p:4,h:'Dịch bếp khỏi dầm, hoặc che dầm bằng trần hạ có thiết kế.'},
 {g:'Phòng ngủ',t:'Đầu giường tựa vào tường WC, bếp hoặc hộp kỹ thuật',p:5,h:'Đổi hướng giường; nếu không đổi được, lót vách bằng tủ đầu giường hoặc tấm cách âm.'},
 {g:'Phòng ngủ',t:'Giường đối diện cửa phòng hoặc cửa WC',p:5,h:'Đổi giường sang vị trí nhìn chéo cửa; dùng bình phong thấp hoặc tủ.'},
 {g:'Cầu thang',t:'Cầu thang đặt ở trung cung (giữa nhà)',p:10,h:'Thu nhỏ hoặc dịch cầu thang ra biên; nếu giữ, cần ánh sáng và lỗ thông tầng tốt.'},
 {g:'Cầu thang',t:'Bậc đầu cầu thang hướng thẳng ra cửa chính',p:5,h:'Bố trí bình phong hoặc đổi hướng bậc đầu.'},
 {g:'Khu WC',t:'WC không gom về cuối nhà hoặc thiếu thông gió tự nhiên',p:5,h:'Bố trí WC cuối nhà, có cửa sổ hoặc quạt hút để đảm bảo thông gió.'}
];

/* ---------- Đổi dương lịch -> âm lịch Việt Nam (Hồ Ngọc Đức, 2004), UTC+7 ---------- */
function INT(d){return Math.floor(d);}
function jdFromDate(dd,mm,yy){
  const a=INT((14-mm)/12), y=yy+4800-a, m=mm+12*a-3;
  let jd=dd+INT((153*m+2)/5)+365*y+INT(y/4)-INT(y/100)+INT(y/400)-32045;
  if(jd<2299161) jd=dd+INT((153*m+2)/5)+365*y+INT(y/4)-32083;
  return jd;
}
function getNewMoonDay(k,tz){
  const T=k/1236.85,T2=T*T,T3=T2*T,dr=Math.PI/180;
  let Jd1=2415020.75933+29.53058868*k+0.0001178*T2-0.000000155*T3;
  Jd1+=0.00033*Math.sin((166.56+132.87*T-0.009173*T2)*dr);
  const M=359.2242+29.10535608*k-0.0000333*T2-0.00000347*T3;
  const Mpr=306.0253+385.81691806*k+0.0107306*T2+0.00001236*T3;
  const F=21.2964+390.67050646*k-0.0016528*T2-0.00000239*T3;
  let C1=(0.1734-0.000393*T)*Math.sin(M*dr)+0.0021*Math.sin(2*dr*M);
  C1=C1-0.4068*Math.sin(Mpr*dr)+0.0161*Math.sin(dr*2*Mpr);
  C1=C1-0.0004*Math.sin(dr*3*Mpr);
  C1=C1+0.0104*Math.sin(dr*2*F)-0.0051*Math.sin(dr*(M+Mpr));
  C1=C1-0.0074*Math.sin(dr*(M-Mpr))+0.0004*Math.sin(dr*(2*F+M));
  C1=C1-0.0004*Math.sin(dr*(2*F-M))-0.0006*Math.sin(dr*(2*F+Mpr));
  C1=C1+0.0010*Math.sin(dr*(2*F-Mpr))+0.0005*Math.sin(dr*(2*Mpr+M));
  let deltat;
  if(T<-11) deltat=0.001+0.000839*T+0.0002261*T2-0.00000845*T3-0.000000081*T*T3;
  else deltat=-0.000278+0.000265*T+0.000262*T2;
  const JdNew=Jd1+C1-deltat;
  return INT(JdNew+0.5+tz/24);
}
function getSunLongitude(jdn,tz){
  const T=(jdn-2451545.5-tz/24)/36525,T2=T*T,dr=Math.PI/180;
  const M=357.52910+35999.05030*T-0.0001559*T2-0.00000048*T*T2;
  const L0=280.46645+36000.76983*T+0.0003032*T2;
  let DL=(1.914600-0.004817*T-0.000014*T2)*Math.sin(dr*M);
  DL=DL+(0.019993-0.000101*T)*Math.sin(dr*2*M)+0.000290*Math.sin(dr*3*M);
  let L=L0+DL;
  L=L*dr; L=L-Math.PI*2*INT(L/(Math.PI*2));
  return INT(L/Math.PI*6);
}
function getLunarMonth11(yy,tz){
  const off=jdFromDate(31,12,yy)-2415021;
  const k=INT(off/29.530588853);
  let nm=getNewMoonDay(k,tz);
  if(getSunLongitude(nm,tz)>=9) nm=getNewMoonDay(k-1,tz);
  return nm;
}
function getLeapMonthOffset(a11,tz){
  const k=INT((a11-2415021.076998695)/29.530588853+0.5);
  let last=0,i=1;
  let arc=getSunLongitude(getNewMoonDay(k+i,tz),tz);
  do{ last=arc; i++; arc=getSunLongitude(getNewMoonDay(k+i,tz),tz); } while(arc!=last && i<14);
  return i-1;
}
function convertSolar2Lunar(dd,mm,yy,tz=7){
  const dayNumber=jdFromDate(dd,mm,yy);
  const k=INT((dayNumber-2415021.076998695)/29.530588853);
  let monthStart=getNewMoonDay(k+1,tz);
  if(monthStart>dayNumber) monthStart=getNewMoonDay(k,tz);
  let a11=getLunarMonth11(yy,tz), b11=a11, lunarYear;
  if(a11>=monthStart){ lunarYear=yy; a11=getLunarMonth11(yy-1,tz); }
  else { lunarYear=yy+1; b11=getLunarMonth11(yy+1,tz); }
  const lunarDay=dayNumber-monthStart+1;
  const diff=INT((monthStart-a11)/29);
  let leap=0, lunarMonth=diff+11;
  if(b11-a11>365){
    const leapMonthDiff=getLeapMonthOffset(a11,tz);
    if(diff>=leapMonthDiff){ lunarMonth=diff+10; if(diff==leapMonthDiff) leap=1; }
  }
  if(lunarMonth>12) lunarMonth-=12;
  if(lunarMonth>=11 && diff<4) lunarYear-=1;
  return [lunarDay,lunarMonth,lunarYear,leap];
}

/* ---------------- Tiện ích ---------------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function sumDigits(n){while(n>9)n=String(n).split('').reduce((a,b)=>a+ +b,0);return n;}
function kuaOf(y,g){
  const s=sumDigits(y);
  let v = g==='nam' ? 11-s : s+4;
  let k=((v-1)%9+9)%9+1;
  if(k===5) k = g==='nam'?2:8;
  return k;
}
function han(by,bu){
  const tm=bu-by+1;
  const tamTai=TAM_TAI[chiOf(by)].includes(chiOf(bu));
  const kl=KIM_LAU[tm%9]||null;
  const hoIdx=(Math.floor(tm/10)+tm%10+5)%6;
  const hoPham=[2,4,5].includes(hoIdx);
  return {tm,tamTai,kl,ho:HOANG_OC[hoIdx],hoPham,pass:!tamTai&&!kl&&!hoPham};
}
function syncLunar(){
  const d=parseInt($('sd').value), m=parseInt($('sm').value), y=parseInt($('sy').value), h=parseInt($('sh').value);
  const info=$('lunarInfo');
  const clear=(msg)=>{ $('ld').value=''; $('lm').value=''; $('by').value=''; $('lcc').value=''; $('lunarFlag').textContent=''; info.textContent=msg; info.classList.remove('ok'); };
  if(!d||!m||!y||isNaN(h)){ clear('Nhập đủ ngày, tháng, năm dương lịch.'); return; }
  if(y<1900||y>2099){ clear('Năm dương lịch cần từ 1900 đến 2099.'); return; }
  const dt=new Date(Date.UTC(y,m-1,d));
  if(dt.getUTCDate()!==d||dt.getUTCMonth()!==m-1){ clear('Ngày dương lịch không hợp lệ.'); return; }
  let dd=d, mm=m, yy=y;
  const shifted = $('tyNext').checked && h>=23;
  if(shifted){ const nx=new Date(Date.UTC(y,m-1,d+1)); dd=nx.getUTCDate(); mm=nx.getUTCMonth()+1; yy=nx.getUTCFullYear(); }
  const r=convertSolar2Lunar(dd,mm,yy,7);
  $('ld').value=r[0]; $('lm').value=r[1]+(r[3]?' (nhuận)':''); $('by').value=r[2];
  $('lcc').value=CAN[((r[2]-4)%10+10)%10]+' '+CHI[chiOf(r[2])];
  $('lunarFlag').textContent=shifted?'· tính theo ngày sau (giờ Tý)':'';
  info.innerHTML='<b>Quy đổi âm lịch:</b> ngày '+r[0]+' tháng '+r[1]+(r[3]?' (nhuận)':'')+' năm '+r[2]+' ('+$('lcc').value+')';
  info.classList.add('ok');
}

/* ---------------- Tab 1 ---------------- */
let dirStar={};
function compass(k,door){
  const R=118; let out='';
  const p=a=>[R*Math.sin(a),-R*Math.cos(a)];
  for(const [tr,info] of Object.entries(TRI_DIR)){
    const st=dirStar[tr];
    const good=GOOD_KEYS.includes(st);
    const a=info.a*Math.PI/180;
    const [x1,y1]=p(a-Math.PI/8), [x2,y2]=p(a+Math.PI/8);
    const isDoor=door===tr;
    out+=`<path d="M0 0L${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}Z" fill="${good?'#2e7d6b':'#b23a3a'}" stroke="${isDoor?'#f5c26b':'#0e1116'}" stroke-width="${isDoor?5:2}"/>`;
    const lx=80*Math.sin(a), ly=-80*Math.cos(a);
    out+=`<text x="${lx}" y="${ly-2}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${tr}</text>
          <text x="${lx}" y="${ly+11}" text-anchor="middle" font-size="10" fill="#fff">${BT_NAME[st]}</text>`;
  }
  out+=`<circle r="34" fill="#171c26" stroke="#364154"/>
        <text y="-2" text-anchor="middle" font-size="18" font-weight="700" fill="#e6eaf2">${k}</text>
        <text y="13" text-anchor="middle" font-size="10" fill="#8b97ab">${KUA_INFO[k]}</text>
        <text y="-134" text-anchor="middle" font-size="11" font-weight="700" fill="#8b97ab">N</text>`;
  return `<svg viewBox="-145 -145 290 290" width="100%" style="max-width:340px">${out}</svg>`;
}
function renderTab1(){
  const by=parseInt($('by').value), bu=parseInt($('bu').value);
  const g=$('gNu').checked?'nu':'nam';
  const door=$('door').value;
  if(!by||!bu||bu<by){
    $('kuaBox').innerHTML='<div class="hint">Nhập năm sinh âm lịch và năm dự kiến xây (năm xây phải sau năm sinh).</div>';
    $('hanBox').innerHTML='<h2>Hạn xây dựng</h2><div class="hint">Chưa đủ dữ liệu.</div>';
    $('compass').innerHTML=''; window.FS_STATE=null; return;
  }
  const k=kuaOf(by,g), tri=KUA_INFO[k];
  const dong=[1,3,4,9].includes(k);
  const arr=BT[k];
  dirStar={}; arr.forEach((tr,i)=>dirStar[tr]=BT_ORDER[i]);
  window.FS_STATE={k,tri,dong,dirStar,gender:g==='nu'?'Nữ':'Nam',by,lcc:$('lcc').value,door:Object.keys(TRI_DIR).find(t=>TRI_DIR[t].d===door)||null,TRI_DIR,BT_NAME,GOOD_KEYS};

  let html=`<div class="tag">Cung phi</div>
    <div class="big">Cung ${tri} · Kua ${k}</div>
    <div class="hint">${dong?'Đông tứ mệnh':'Tây tứ mệnh'} · hợp hướng ${dong?GROUP_DIRS.dong:GROUP_DIRS.tay}</div>
    <div style="margin-top:10px">`;
  arr.forEach((tr,i)=>{
    const st=BT_ORDER[i], good=GOOD_KEYS.includes(st);
    html+=`<div class="stat"><span>${BT_NAME[st]} — ${TRI_DIR[tr].d}</span><span class="badge ${good?'good':'bad'}">${good?'Tốt':'Xấu'}</span></div>`;
  });
  html+='</div>';
  const doorTri=Object.keys(TRI_DIR).find(t=>TRI_DIR[t].d===door)||null;
  if(doorTri){
    const st=dirStar[doorTri], good=GOOD_KEYS.includes(st);
    html+=`<div class="note" style="margin-top:12px">Cửa chính hướng <b>${door}</b>: sao <b>${BT_NAME[st]}</b> — <span class="badge ${good?'good':'bad'}">${good?'Tốt':'Xấu'}</span></div>`;
  }
  $('kuaBox').innerHTML=html;
  $('compass').innerHTML=compass(k,doorTri);

  const h=han(by,bu);
  let hh=`<h2>Hạn xây dựng (năm ${bu})</h2>
    <div class="hint">Tuổi mụ: ${h.tm}</div>
    <div style="margin-top:8px">
      <div class="stat"><span>Tam Tai (chi năm ${CHI[chiOf(bu)]})</span><span class="badge ${h.tamTai?'bad':'good'}">${h.tamTai?'Phạm':'Đạt'}</span></div>
      <div class="stat"><span>Kim Lâu${h.kl?' ('+h.kl+')':''}</span><span class="badge ${h.kl?'bad':'good'}">${h.kl?'Phạm':'Đạt'}</span></div>
      <div class="stat"><span>Hoang Ốc (${h.ho})</span><span class="badge ${h.hoPham?'bad':'good'}">${h.hoPham?'Phạm':'Đạt'}</span></div>
    </div>`;
  if(h.pass){
    hh+=`<div class="note ok">Năm ${bu} đạt cả ba hạn. Có thể khởi công.</div>`;
  } else {
    let sug=null;
    for(let d=1;d<=8&&!sug;d++){
      for(const y of [bu+d,bu-d]){
        if(y>by && han(by,y).pass){ sug=y; break; }
      }
    }
    hh+=`<div class="note">Năm ${bu} đang phạm hạn. Gợi ý mượn tuổi: ${sug?`cân nhắc năm <b>${sug}</b> (đạt cả ba hạn, gần nhất).`:'trong khoảng ±8 năm chưa có năm đạt cả ba hạn.'} Quyết định cuối cùng nên tham khảo thầy phong thủy của gia đình.</div>`;
  }
  $('hanBox').innerHTML=hh;
  renderTab4(by);
}

/* ---------------- Tab 2 ---------------- */
function renderTab2(){
  if(!$('checkList').dataset.built){
    $('checkList').innerHTML=CHECK.map((c,i)=>`<label class="item" for="ck${i}"><input type="checkbox" id="ck${i}"><span><span class="tag">${c.g}</span><br>${esc(c.t)}</span></label>`).join('');
    $('checkList').dataset.built='1';
  }
  let pen=0; const fixes=[];
  CHECK.forEach((c,i)=>{ if($('ck'+i).checked){ pen+=c.p; fixes.push(c); } });
  const score=Math.max(0,100-pen);
  const col=score>=85?'#2e7d6b':score>=65?'#c9a66b':'#b23a3a';
  $('score').textContent=score+'/100';
  $('scoreBar').style.width=score+'%';
  $('scoreBar').style.background=col;
  $('scoreTxt').textContent=fixes.length?`Có ${fixes.length} lỗi được đánh dấu, tổng điểm trừ ${pen}.`:'Chưa có lỗi nào được đánh dấu.';
  $('fixList').innerHTML=fixes.map(c=>`<div class="stat" style="display:block"><b>${esc(c.t)}</b><div class="hint" style="margin-top:3px">Gợi ý hóa giải: ${esc(c.h)}</div></div>`).join('');
  window._checkResult={score,fixes};

  const n=parseInt($('stairs').value);
  if(n>0){
    const r=n%4;
    const map={1:['Sinh','good','Nằm trong cung Sinh, nên giữ.'],2:['Lão','neu','Cung Lão, ở mức trung tính.'],3:['Bệnh','bad','Cung Bệnh, nên hóa giải bằng ánh sáng và cây xanh.'],0:['Tử','bad','Cung Tử, nên điều chỉnh số bậc hoặc chiều bậc.']};
    const [nm,cls,txt]=map[r];
    $('stairRes').innerHTML=`${n} bậc → <span class="badge ${cls}">${nm}</span> ${txt}`;
    window._stairRes={n,nm};
  } else {
    $('stairRes').textContent='Chu kỳ 4: Sinh - Lão - Bệnh - Tử, ưu tiên dư 1 là Sinh.';
    window._stairRes=null;
  }
}

/* ---------------- Tab 3 ---------------- */
const RULERS=[
  {L:52.2,n:'Thước 52.2 cm',sub:'Thông thủy',use:'Cửa đi, cửa sổ, ô thoáng'},
  {L:42.9,n:'Thước 42.9 cm',sub:'Dương trạch',use:'Khối xây dựng, bệ bếp, bậc tam cấp, nội thất đặc'},
  {L:38.8,n:'Thước 38.8 cm',sub:'Âm phần',use:'Bàn thờ, tủ thờ'}
];
const CUNG=[{n:'Tài',g:1},{n:'Bệnh',g:0},{n:'Ly',g:0},{n:'Nghĩa',g:1},{n:'Quan',g:1},{n:'Kiếp',g:0},{n:'Hại',g:0},{n:'Cát',g:1}];
function cungAt(L,d){
  const seg=L/8, p=((d%L)+L)%L;
  const i=Math.min(7,Math.floor(p/seg));
  return {i,p,seg,inPos:p-i*seg};
}
function rulerRes(R,d){
  const c=cungAt(R.L,d);
  const cur=CUNG[c.i];
  let adj=null;
  if(!cur.g){
    outer: for(let t=1;t<=R.L*100;t++){
      for(const s of [1,-1]){
        const dd=s*t/100;
        if(CUNG[cungAt(R.L,d+dd).i].g){ adj=dd; break outer; }
      }
    }
  }
  return {...c,cur,adj,target:adj!==null?CUNG[cungAt(R.L,d+adj).i].n:null};
}
function renderTab3(){
  const d=parseFloat($('dimInput').value);
  if(isNaN(d)){ $('rulerGrid').innerHTML=''; return; }
  $('rulerGrid').innerHTML=RULERS.map(R=>{
    const r=rulerRes(R,d);
    const bar=CUNG.map(c=>`<div style="background:${c.g?'#b23a3a':'#232a36'}">${c.n}</div>`).join('');
    let sug='';
    if(r.adj!==null){
      sug=`<div class="note">Gợi ý: ${r.adj>0?'tăng':'giảm'} <b>${Math.abs(r.adj).toFixed(2)} cm</b> để vào cung ${r.target} (tốt) gần nhất.</div>`;
    }
    return `<div class="card">
      <div class="tag">${R.sub}</div>
      <h2 style="margin-top:4px">${R.n}</h2>
      <div class="hint">${R.use}</div>
      <div style="margin-top:12px"><span class="big" style="color:${r.cur.g?'#ff8f91':'#e6eaf2'}">${r.cur.n}</span>
        <span class="badge ${r.cur.g?'good':'bad'}" style="margin-left:8px">${r.cur.g?'Cung đỏ · Tốt':'Cung đen · Xấu'}</span></div>
      <div class="ruler">${bar}<div class="marker" style="left:${(r.p/R.L*100).toFixed(2)}%"></div></div>
      <div class="hint">Cung lớn: ${r.cur.n} (cung ${r.i+1}/8). Cung nhỏ, tức vị trí trong cung: ${r.inPos.toFixed(2)} / ${r.seg.toFixed(3)} cm.</div>
      ${sug}
    </div>`;
  }).join('');
}

/* ---------------- Tab 4 ---------------- */
function renderTab4(by){
  if(!by){ $('napBox').textContent='Nhập năm sinh ở tab 1.'; $('palBox').innerHTML=''; return; }
  const idx=sixtyOf(by)>>1;
  const [nap,el]=NAP[idx];
  $('napBox').innerHTML=`<div class="big" style="font-size:20px">${nap}</div>
    <div class="hint">Năm ${CAN[((by-4)%10+10)%10]} ${CHI[chiOf(by)]} · mệnh <b>${el}</b></div>`;
  const mother=Object.keys(GEN).find(k=>GEN[k]===el);
  const child=GEN[el];
  const ctrl=Object.keys(KHAC).find(k=>KHAC[k]===el);
  const groups=[
    ['Chủ đạo (cùng mệnh)',el],
    ['Hỗ trợ (hành sinh ra mệnh)',mother],
    ['Tiết chế nhẹ (mệnh sinh ra)',child],
    ['Nên hạn chế (hành khắc mệnh)',ctrl]
  ];
  $('palBox').innerHTML=groups.map(([lab,e])=>`<div class="grp">${lab} · ${e}</div>
    <div class="chips">${PAL[e].map(([hex,nm])=>`<div class="chip"><i style="background:${hex}"></i><span>${nm} <span class="hint">${hex}</span></span></div>`).join('')}</div>`).join('');
  window._nap={nap,el,mother,child,ctrl};
}

/* ---------------- Tóm tắt ---------------- */
function buildSummary(){
  const by=parseInt($('by').value), bu=parseInt($('bu').value);
  const g=$('gNu').checked?'Nữ':'Nam';
  const door=$('door').value;
  const lines=['PHONG THỦY XÂY DỰNG – TÓM TẮT',''];
  if(by&&bu&&bu>=by){
    const k=kuaOf(by,g==='Nam'?'nam':'nu'), tri=KUA_INFO[k];
    const arr=BT[k];
    const good=arr.map((tr,i)=>[BT_ORDER[i],tr]).filter(([s])=>GOOD_KEYS.includes(s)).map(([s,tr])=>`${BT_NAME[s]} (${TRI_DIR[tr].d})`);
    const bad=arr.map((tr,i)=>[BT_ORDER[i],tr]).filter(([s])=>!GOOD_KEYS.includes(s)).map(([s,tr])=>`${BT_NAME[s]} (${TRI_DIR[tr].d})`);
    lines.push(`Gia chủ: ${g}, sinh năm ${CAN[((by-4)%10+10)%10]} ${CHI[chiOf(by)]} (${by} âm lịch)`);
    lines.push(`Cung phi: ${tri} (Kua ${k}), ${[1,3,4,9].includes(k)?'Đông tứ mệnh':'Tây tứ mệnh'}`);
    lines.push(`Hướng tốt: ${good.join('; ')}`);
    lines.push(`Hướng xấu: ${bad.join('; ')}`);
    if(door){
      const tr=Object.keys(TRI_DIR).find(t=>TRI_DIR[t].d===door);
      const s=BT_ORDER[arr.indexOf(tr)];
      lines.push(`Cửa chính hướng ${door}: ${GOOD_KEYS.includes(s)?'tốt':'xấu'} (sao ${BT_NAME[s]})`);
    }
    const h=han(by,bu);
    lines.push(`Hạn năm xây ${bu} (tuổi mụ ${h.tm}): Tam Tai ${h.tamTai?'phạm':'đạt'}; Kim Lâu ${h.kl?'phạm ('+h.kl+')':'đạt'}; Hoang Ốc ${h.hoPham?'phạm ('+h.ho+')':'đạt'}`);
  } else {
    lines.push('Chưa nhập đủ năm sinh và năm xây ở tab 1.');
  }
  if(window._nap){
    const n=window._nap;
    lines.push(`Ngũ hành nạp âm: ${n.nap}, mệnh ${n.el}`);
    lines.push(`Màu và vật liệu nên dùng: ${PAL[n.el].map(x=>x[1]).join(', ')}; hỗ trợ thêm ${PAL[n.mother].map(x=>x[1]).join(', ')}`);
    lines.push(`Hạn chế: ${PAL[n.ctrl].map(x=>x[1]).join(', ')}`);
  }
  if(window._checkResult){
    const c=window._checkResult;
    lines.push('');
    lines.push(`Checklist mặt bằng: ${c.score}/100`);
    if(c.fixes.length) c.fixes.forEach(f=>lines.push(`- ${f.t}. Hóa giải: ${f.h}`));
    else lines.push('- Không có lỗi được đánh dấu.');
  }
  if(window._stairRes) lines.push(`Cầu thang ${window._stairRes.n} bậc: cung ${window._stairRes.nm}`);
  lines.push('');
  lines.push('Lưu ý: bản tóm tắt mang tính tham khảo, cần đối chiếu với tài liệu và kiến trúc thực tế.');
  return lines.join('\n');
}

/* ---------------- Điều phối ---------------- */
const DIR8=['Bắc','Đông Bắc','Đông','Đông Nam','Nam','Tây Nam','Tây','Tây Bắc'];
/* hướng nhà nhập bằng độ -> tự chọn hướng cửa chính tương ứng (mỗi hướng rộng 45°) */
function syncDoorDeg(){
  const v=$('doorDeg').value; if(v===''||isNaN(+v)) return;
  $('door').value=DIR8[Math.round((((+v)%360)+360)%360/45)%8];
}
document.addEventListener('change',e=>{ if(e.target.id==='door'){ $('doorDeg').value=''; } },true);
function renderAll(){
  syncDoorDeg();
  syncLunar();
  renderTab1();
  renderTab2();
  renderTab3();
  $('sumBox').value=buildSummary();
  if(window.FS_onChange) window.FS_onChange();
}
document.addEventListener('input',e=>{
  if(e.target.id==='dimRange') $('dimInput').value=e.target.value;
  if(e.target.id==='dimInput'){ const v=Math.max(0,Math.min(200,parseFloat(e.target.value)||0)); $('dimRange').value=v; }
  renderAll();
});
document.addEventListener('change',renderAll);

document.querySelectorAll('#nav button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('#nav button').forEach(x=>x.classList.toggle('on',x===b));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.id===b.dataset.tab));
  $('content').scrollTop=0;
  document.body.classList.toggle('nt1',b.dataset.tab!=='t1');
  $('pHint').hidden=b.dataset.tab!=='t1'; $('disc').hidden=b.dataset.tab==='t1';
  document.querySelector('.wrap').classList.toggle('full',b.dataset.tab==='t1');
  if(window.FS_onShow) window.FS_onShow(b.dataset.tab);
}));

$('copyBtn').addEventListener('click',()=>{
  const txt=$('sumBox').value;
  const fallback=()=>{ $('sumBox').select(); $('copyMsg').textContent='Đã chọn văn bản, hãy nhấn Ctrl+C.'; };
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(()=>{ $('copyMsg').textContent='Đã sao chép.'; }).catch(fallback);
  } else fallback();
});

renderAll();
})();
