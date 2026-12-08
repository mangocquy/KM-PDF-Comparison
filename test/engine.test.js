const E = require('../src/engine.js');
const W = 900, H = 640;
function canvas() { const a = new Uint8ClampedArray(W * H * 4).fill(255); return a; }
function rect(a, x0, y0, x1, y1, v = 0) { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (x<0||y<0||x>=W||y>=H) continue; const i = (y * W + x) * 4; a[i] = a[i+1] = a[i+2] = v; } }
function line(a, x0, y0, x1, y1) { // 2px lines axis aligned
  if (y0 === y1) rect(a, x0, y0, x1, y0 + 2); else rect(a, x0, y0, x0 + 2, y1);
}
function drawBase(a, ox, oy) {
  rect(a, 50+ox, 50+oy, 850+ox, 52+oy); rect(a, 50+ox, 590+oy, 850+ox, 592+oy);
  rect(a, 50+ox, 50+oy, 52+ox, 592+oy); rect(a, 848+ox, 50+oy, 850+ox, 592+oy);
  for (let i = 0; i < 6; i++) rect(a, 120+ox+i*110, 100+oy, 122+ox+i*110, 300+oy);
  rect(a, 100+ox, 400+oy, 500+ox, 402+oy); rect(a, 100+ox, 480+oy, 700+ox, 482+oy);
}
let ok = true; const t = (name, cond, info='') => { console.log((cond ? 'PASS' : 'FAIL') + ' ' + name + ' ' + info); if (!cond) ok = false; };
const params = { threshold: 110, tol: 2, marginPx: 5, cluster: 28, minPixels: 6, auto: true };

// 1. giống hệt
{ const a = canvas(), b = canvas(); drawBase(a,0,0); drawBase(b,0,0);
  const r = E.compare(a,b,W,H,params); t('giống hệt: 0 vùng', r.regions.length===0, 'sim='+r.stats.similarity.toFixed(1)); t('giống hệt: similarity 100', r.stats.similarity>99.9); }
// 2. dịch (7,-5) + thêm 1 nét + xoá 1 nét
{ const a = canvas(), b = canvas(); drawBase(a,0,0); drawBase(b,7,-5);
  rect(b, 600+7, 120-5, 760+7, 150-5);        // thêm khối
  rect(b, 100+7, 480-5, 700+7, 482-5, 255);   // xoá đường ngang (đè trắng)
  const r = E.compare(a,b,W,H,params);
  t('auto-align tìm đúng dịch chuyển', r.shift.dx===-7 && r.shift.dy===5, JSON.stringify(r.shift));
  const types = r.regions.map(x=>x.type).join(',');
  t('có đúng 2 vùng thay đổi', r.regions.length===2, types + ' ' + JSON.stringify(r.regions.map(x=>[x.x,x.y,x.w,x.h])));
  t('có 1 vùng added và 1 removed', types.includes('added') && types.includes('removed')); }
// 3. không auto-align → nhiều vùng hơn do lệch
{ const a = canvas(), b = canvas(); drawBase(a,0,0); drawBase(b,7,-5);
  const r = E.compare(a,b,W,H,{...params,auto:false}); t('không căn chỉnh thì thấy lệch', r.regions.length>0); }
// 4. nhiễu nhỏ bị bỏ qua
{ const a = canvas(), b = canvas(); drawBase(a,0,0); drawBase(b,0,0); rect(b,300,350,302,352);
  const r = E.compare(a,b,W,H,{...params,minPixels:10}); t('đốm nhiễu 4px bị lọc', r.regions.length===0); }
// 5. nền xám (scan)
{ const a = canvas(), b = canvas(); a.fill(0); b.fill(0); for(let i=0;i<W*H*4;i+=4){a[i]=a[i+1]=a[i+2]=228;a[i+3]=255;b[i]=b[i+1]=b[i+2]=240;b[i+3]=255;}
  drawBase(a,0,0); drawBase(b,0,0); const r=E.compare(a,b,W,H,params); t('nền giấy xám khác nhau vẫn khớp', r.regions.length===0, 'sim='+r.stats.similarity.toFixed(1)); }
// 6. thời gian ở khổ lớn
{ const BW=3300,BH=2340; const mk=()=>new Uint8ClampedArray(BW*BH*4).fill(255);
  const a=mk(), b=mk(); for(let y=200;y<202;y++)for(let x=100;x<3000;x++){a[(y*BW+x)*4]=0;a[(y*BW+x)*4+1]=0;a[(y*BW+x)*4+2]=0;b[((y+3)*BW+x+4)*4]=0;b[((y+3)*BW+x+4)*4+1]=0;b[((y+3)*BW+x+4)*4+2]=0;}
  const t0=Date.now(); const r=E.compare(a,b,BW,BH,params); const ms=Date.now()-t0; t('A1@100dpi chạy < 8s', ms<8000, ms+'ms shift='+JSON.stringify(r.shift)); }
process.exit(ok?0:1);
