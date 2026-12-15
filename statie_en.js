(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const f=(x,d=1)=>Number(x||0).toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d});
const pad=n=>String(n).padStart(2,'0');
const hhmm=m=>{m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(Math.floor(m%60))};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const g=(h,m,s)=>{let d=Math.abs(h-m);d=Math.min(d,24-d);return Math.exp(-(d*d)/(2*s*s))};
const fRes=h=>0.3+0.28*g(h,7.5,1.3)+0.7*g(h,20.2,2.1)+0.12*g(h,13,2.5);
const fCom=h=>0.35+0.65*g(h,12.5,3.5);
const fInd=h=>0.82+0.1*Math.sin(h/24*6*Math.PI);
const LV={'220':{c:'var(--v220)',un:220},'110':{c:'var(--hv)',un:110},'20':{c:'var(--mv)',un:20},'04':{c:'var(--lv)',un:0.4}};
const lvl=n=>n.split('|')[0];
const LIM={'220':[198,245],'110':[99,123],'20':[18,22],'04':[0.36,0.44]};const outL=(l,U)=>U<LIM[l][0]?-1:U>LIM[l][1]?1:0;

/* ================= topologie ================= */
const DEV=[],W=[],SYM=[],TXT=[],TR=[],SRC=[],LOAD=[],CELLS={};
const dev=(id,t,a,b,x,y,lab,cell,o={})=>{const d={id,t,a,b,x,y,lab,cell,st:1,...o};DEV.push(d);return d};
const wire=(n,d,cls)=>W.push({n,d,cls});
const txt=(x,y,s,o={})=>TXT.push({x,y,s,...o});
const B={};
function bar(id,lv,x1,x2,y,name,labX,valX){const n=lv+'|'+id;B[id]={n,x1,x2,y,lv,name};wire(n,`M${x1} ${y}H${x2}`,'bar');txt(labX??x1,y-7,name,{c:'blab'});txt(valX??x2,y-7,'',{id:'u-'+id,c:'bval',a:valX?'start':'end'});return n}
function cell(k,name,lv,type){CELLS[k]={k,name,lv,type,devs:[]};return CELLS[k]}
function dot(x,y,n){SYM.push(`<circle class="jd" data-n="${n}" cx="${x}" cy="${y}" r="3"/>`)}
/* celulă cu două sisteme de bare; dir -1 = ieșire în sus, +1 = în jos */
function dbl(k,name,lv,x,b1,b2,dir,type){
 const c=cell(k,name,lv,type),y1=B[b1].y,y2=B[b2].y,near=dir<0?Math.min(y1,y2):Math.max(y1,y2);
 const ys=near+dir*22,yj=near+dir*40,yq=yj+dir*24,ytc=yq+dir*20,yl=ytc+dir*22,ye=yl+dir*30;
 const j=lv+'|'+k+'.j',q=lv+'|'+k+'.q',l=lv+'|'+k+'.l',xa=x-14,xb=x+14;
 wire(B[b1].n,`M${xa} ${y1}V${ys}`);wire(B[b2].n,`M${xb} ${y2}V${ys}`);dot(xa,y1,B[b1].n);dot(xb,y2,B[b2].n);
 wire(j,`M${xa} ${ys}V${yj}H${xb}V${ys}M${x} ${yj}V${yq}`);
 wire(q,`M${x} ${yq}V${yl}`);wire(l,`M${x} ${yl}V${ye}M${x} ${yl+dir*14}H${x+13}`);
 SYM.push(`<g data-n="${q}" class="tcs"><circle cx="${x}" cy="${ytc}" r="5"/></g>`);
 c.devs.push(dev(k+'.SB1','S',B[b1].n,j,xa,ys,'SB1',k,{bus:b1}),dev(k+'.SB2','S',B[b2].n,j,xb,ys,'SB2',k,{bus:b2}),
  dev(k+'.Q','Q',j,q,x,yq,'Q',k),dev(k+'.SL','S',q,l,x,yl,type==='tr'?'ST':'SL',k),dev(k+'.CLP','E',l,'GND',x+20,yl+dir*14,type==='tr'?'ES-T':'ES-L',k,{role:'L'}));
 if(lv==='220'){const y1c=yj+dir*12,y2c=yq+dir*31;wire(j,`M${x} ${y1c}H${x-13}`);wire(q,`M${x} ${y2c}H${x-13}`);
  c.devs.push(dev(k+'.CLPB','E',j,'GND',x-20,y1c,'ES-CB',k,{role:'CB'}),dev(k+'.CLPQ','E',q,'GND',x-20,y2c,type==='tr'?'ES-CT':'ES-CL',k,{role:'CQ'}))}
 Object.assign(c,{x,j,q,l,ye,dir,b1,b2});return c;
}
/* celulă cu bară simplă (20 kV, 0,4 kV) */
function sgl(k,name,lv,x,b,dir,type,noE){
 const c=cell(k,name,lv,type),yb=B[b].y,ys=yb+dir*20,yq=yb+dir*44,ye=yb+dir*(noE?62:84);
 const j=lv+'|'+k+'.j',l=lv+'|'+k+'.l';
 wire(B[b].n,`M${x} ${yb}V${ys}`);dot(x,yb,B[b].n);wire(j,`M${x} ${ys}V${yq}`);wire(l,`M${x} ${yq}V${ye}`+(noE?'':`M${x} ${yq+dir*20}H${x+13}`));
 c.devs.push(dev(k+'.S','S',B[b].n,j,x,ys,'S',k,{bus:b}),dev(k+'.Q','Q',j,l,x,yq,'Q',k));
 if(!noE)c.devs.push(dev(k+'.CLP','E',l,'GND',x+20,yq+dir*20,'ES',k,{role:'L'}));
 Object.assign(c,{x,j,l,ye,dir,b});return c;
}
/* cuplă transversală */
function ct(k,name,lv,xa,xb,b1,b2,dir){
 const c=cell(k,name,lv,'ct'),y1=B[b1].y,y2=B[b2].y,near=dir<0?Math.min(y1,y2):Math.max(y1,y2),ys=near+dir*22,yb=near+dir*48,xm=(xa+xb)/2;
 const a=lv+'|'+k+'.a',b=lv+'|'+k+'.b';
 wire(B[b1].n,`M${xa} ${y1}V${ys}`);wire(B[b2].n,`M${xb} ${y2}V${ys}`);dot(xa,y1,B[b1].n);dot(xb,y2,B[b2].n);
 wire(a,`M${xa} ${ys}V${yb}H${xm}`);wire(b,`M${xm} ${yb}H${xb}V${ys}`);SYM.push(`<g data-n="${b}" class="tcs"><circle cx="${(xm+xb)/2}" cy="${yb}" r="5"/></g>`);txt(xm,yb+dir*20,'Bus coupler',{c:'clab',a:'middle'});txt(xm,yb+dir*34,'',{id:'m-'+k,c:'cval',a:'middle'});
 c.devs.push(dev(k+'.SB1','S',B[b1].n,a,xa,ys,'SB1',k,{bus:b1}),dev(k+'.Q','Q',a,b,xm,yb,'Q',k),dev(k+'.SB2','S',b,B[b2].n,xb,ys,'SB2',k,{bus:b2}));
 if(lv==='220'){const yc=(ys+yb)/2+dir*4;wire(a,`M${xa} ${yc}H${xa-13}`);wire(b,`M${xb} ${yc}H${xb+13}`);c.devs.push(dev(k+'.CLPA','E',a,'GND',xa-20,yc,'ES-CB1',k,{role:'CT'}),dev(k+'.CLPB','E',b,'GND',xb+20,yc,'ES-CB2',k,{role:'CT'}))}
 Object.assign(c,{a:b1,b:b2,x:xm,y:yb+dir*16});return c;
}
/* cuplă longitudinală: celulă cu separator spre fiecare secțiune, întrerupător și TC */
function cl(k,name,lv,ba,bb){
 const c=cell(k,name,lv,'cl'),yb=B[ba].y,xl=B[ba].x2-18,xr=B[bb].x1+18,ys=yb-22,yq=yb-56,ytc=yb-78,yt=yb-98,a=lv+'|'+k+'.a',b=lv+'|'+k+'.b';
 wire(B[ba].n,`M${xl} ${yb}V${ys}`);wire(B[bb].n,`M${xr} ${yb}V${ys}`);dot(xl,yb,B[ba].n);dot(xr,yb,B[bb].n);
 wire(a,`M${xl} ${ys}V${yq}`);wire(b,`M${xl} ${yq}V${yt}H${xr}V${ys}`);
 SYM.push(`<g data-n="${b}" class="tcs"><circle cx="${xl}" cy="${ytc}" r="5"/></g>`);
 c.devs.push(dev(k+'.S1','S',B[ba].n,a,xl,ys,'S1A',k,{bus:ba}),dev(k+'.Q','Q',a,b,xl,yq,'Q',k),dev(k+'.S2','S',b,B[bb].n,xr,ys,'S1B',k,{bus:bb}));
 txt((xl+xr)/2,yt-7,'Bus section',{c:'clab',a:'middle'});txt((xl+xr)/2,yt+16,'',{id:'m-'+k,c:'cval',a:'middle'});
 Object.assign(c,{a:ba,b:bb,x:(xl+xr)/2,y:yt});return c;
}
/* celulă de măsură: separator + TT */
function cm(k,name,lv,x,b,dir){
 const c=cell(k,name,lv,'cm'),yb=B[b].y,ys=yb+dir*20,yt=yb+dir*46,t=lv+'|'+k+'.t';
 wire(B[b].n,`M${x} ${yb}V${ys}`);dot(x,yb,B[b].n);wire(t,`M${x} ${ys}V${yt-dir*9}`);
 SYM.push(`<g data-n="${t}" class="tts"><circle cx="${x}" cy="${yt-dir*3}" r="6"/><circle cx="${x}" cy="${yt+dir*5}" r="6"/></g>`);
 c.devs.push(dev(k+'.S','S',B[b].n,t,x,ys,'S',k,{bus:b}));
 if(lv==='220'||lv==='110'){const yD=dir<0?yb-26:yb+14;wire(B[b].n,`M${x-26} ${yb}V${yD}H${x-34}`);dot(x-26,yb,B[b].n);c.devs.push(dev(k+'.CLPB','E',B[b].n,'GND',x-41,yD,'ES-B',k,{role:'B',bar:b}))}
 Object.assign(c,{x,y:yt+dir*22});return c;
}
function xf(id,name,c1,c2,lv1,lv2,sn,uk,rat,step,taps,auto){
 const x=c1.x,y1=c1.ye,y2=c2.ye,cy=(y1+y2)/2,r=Math.min(15,Math.abs(y2-y1)/4.2);
 wire(c1.l,`M${x} ${y1}V${cy-r*1.6}`);wire(c2.l,`M${x} ${y2}V${cy+r*1.6}`);
 const t={id,name,hv:c1.l,lv:c2.l,lv1,lv2,sn,uk,rat,step,taps,tap:0,x,cy,r,auto,cells:[c1.k,c2.k]};TR.push(t);
 if(auto){const top=cy-r*1.6,bot=cy+r*1.6,R=r*1.05,cc=bot-R;
  SYM.push(`<g class="xf" id="x-${id}"><path class="x1 at" d="M${x} ${top}V${top+5}Q${x+R*1.25} ${top+5} ${x+R} ${cc}"/><circle class="x2" cx="${x}" cy="${cc}" r="${R}"/></g>`)}
 else SYM.push(`<g class="xf" id="x-${id}"><circle class="x1" cx="${x}" cy="${cy-r*0.62}" r="${r}"/><circle class="x2" cx="${x}" cy="${cy+r*0.62}" r="${r}"/></g>`);
 txt(x+r+8,cy-4,name,{c:'nlab2'});txt(x+r+8,cy+12,'',{id:'xt-'+id,c:'nval2'});
 return t;
}
function lineEnd(c,label,kind,o,short){
 const x=c.x,y=c.ye,dir=c.dir;
 SYM.push(`<path data-n="${c.l}" class="arr" d="M${x-5} ${y-dir*2}L${x} ${y+dir*7}L${x+5} ${y-dir*2}Z"/>`);
 txt(x,y+dir*20,short||label,{c:'clab',a:'middle'});txt(x,y+dir*34,'',{id:'m-'+c.k,c:'cval',a:'middle'});
 if(kind==='src')SRC.push({k:c.k,n:c.l,name:label});else LOAD.push({k:c.k,n:c.l,name:label,...o});
}

/* ---- stația ---- */
bar('A1','220',40,920,230,'Bus 1 · 220 kV');bar('A2','220',40,920,262,'Bus 2 · 220 kV');
bar('B1A','110',40,560,610,'Bus 1A · 110 kV',undefined,395);bar('B1B','110',640,1180,610,'Bus 1B · 110 kV',700);bar('B2','110',40,1180,642,'Bus 2 · 110 kV');
bar('C','20',60,1000,940,'Bus 20 kV');bar('D','04',790,1200,1150,'Bus 0.4 kV auxiliary supplies');
const LN=dbl('LN','OHL 220 kV North','220',165,'A1','A2',-1,'line');lineEnd(LN,'OHL 220 kV North','src',{},'OHL North');
const LS=dbl('LS','OHL 220 kV South','220',290,'A1','A2',-1,'line');lineEnd(LS,'OHL 220 kV South','src',{},'OHL South');
cm('CM1','Metering bus 1 · 220 kV','220',385,'A1',-1);cm('CM2','Metering bus 2 · 220 kV','220',385,'A2',1);
const A1h=dbl('A1H','AT1 · 220 kV','220',470,'A1','A2',1,'tr');
ct('CT2','Bus coupler 220 kV','220',610,660,'A1','A2',1);
const A2h=dbl('A2H','AT2 · 220 kV','220',830,'A1','A2',1,'tr');
const A1l=dbl('A1L','AT1 · 110 kV','110',470,'B1A','B2',-1,'tr');
const A2l=dbl('A2L','AT2 · 110 kV','110',830,'B1B','B2',-1,'tr');
function xfC(id,n,a,b,...r){return xf(id,n,CELLS[a],CELLS[b],...r)}
xfC('AT1','AT1 · 200 MVA','A1H','A1L','220','110',200,0.11,121/231,0.0125,8,1);
xfC('AT2','AT2 · 200 MVA','A2H','A2L','220','110',200,0.11,121/231,0.0125,8,1);
const LE=dbl('LE','OHL 110 kV City East','110',165,'B1A','B2',1,'line');lineEnd(LE,'OHL 110 kV City East','load',{pk:42,prof:'res',cos:0.95},'City East');
const LV_=dbl('LV','OHL 110 kV City West','110',275,'B1A','B2',1,'line');lineEnd(LV_,'OHL 110 kV City West','load',{pk:24,prof:'res',cos:0.94},'City West');
cm('CM3','Metering bus 1A · 110 kV','110',360,'B1A',-1);
const T1h=dbl('T1H','T1 · 110 kV','110',440,'B1A','B2',1,'tr');
ct('CT1','Bus coupler 110 kV','110',505,545,'B1A','B2',1);
cl('CL','Bus section 110 kV','110','B1A','B1B');
const LI=dbl('LI','OHL 110 kV Industrial Zone','110',920,'B1B','B2',1,'line');lineEnd(LI,'OHL 110 kV Industrial Zone','load',{pk:48,prof:'ind',cos:0.9},'Ind. Zone');
const LL=dbl('LL','OHL 110 kV Village 1','110',1040,'B1B','B2',1,'line');lineEnd(LL,'OHL 110 kV Village 1','load',{pk:18,prof:'res',cos:0.95},'Village 1');
cm('CM4','Metering bus 1B · 110 kV','110',1140,'B1B',-1);cm('CM5','Metering bus 2 · 110 kV','110',700,'B2',1);
const T1l=sgl('T1L','T1 · 20 kV','20',440,'C',-1,'tr');
xfC('T1','T1 · 40 MVA','T1H','T1L','110','20',40,0.12,21/115,0.0178,9,0);
const feeders=[['F1','Cable 20 kV City North',165,7,'res','City North'],['F2','Cable 20 kV City South',275,6,'res','City South'],['F3','OHL 20 kV Village 2',580,3,'res','Village 2'],['F4','Cable 20 kV Hospital',690,2.2,'com','Hospital'],['F5','OHL 20 kV Industrial park',800,6,'ind','Ind. park']];
for(const [k,n,x,pk,prof,sh] of feeders){const c=sgl(k,n,'20',x,'C',1,'line');lineEnd(c,n,'load',{pk,prof,cos:0.93},sh)}
const TSh=sgl('TSH','Aux. T · 20 kV','20',920,'C',1,'tr');
const TSl=sgl('TSL','Aux. T · 0.4 kV','04',920,'D',-1,'tr',1);
xfC('TSP','Aux. T · 250 kVA','TSH','TSL','20','04',0.25,0.04,0.4/20,0.025,2,0);
const SPL=[['SP1','Rectifier + 220 V DC battery',850,0.03,'Rectifier'],['SP2','Lighting and sockets',960,0.02,'Lighting'],['SP3','Cooling AT1 / AT2',1070,0.06,'AT cooling'],['SP4','Bay heating',1170,0.015,'Heating']];
for(const [k,n,x,pk,sh] of SPL){const c=sgl(k,n,'04',x,'D',1,'sp',1);lineEnd(c,n,'load',{pk,prof:k==='SP3'?'cool':'flat',cos:0.9,sp:1},sh)}

/* ================= stare & schema normală ================= */
const D=id=>DEV.find(d=>d.id===id);
function normal(){
 for(const d of DEV)d.st=d.t==='E'?0:1;
 const set=(id,v)=>{D(id).st=v};
 for(const [k,b] of [['LN','SB2'],['A1H','SB2'],['LS','SB1'],['A2H','SB1'],['A1L','SB2'],['A2L','SB2'],['LE','SB2'],['LV','SB2'],['T1H','SB2'],['LI','SB2'],['LL','SB2']])set(k+'.'+b,0);
 set('CT1.Q',0);
 for(const t of TR)t.tap=t.id==='TSP'?0:t.id==='T1'?-3:0;
}
const st={t:0,run:false,started:false,speed:10,il:true,art:true,ld:100,u220:229,F:{},rar:{},tm:{},hist:[],logs:[],last:{},R:null,bat:100,ex:null,exLost:false,sel:null,pend:null};
normal();

/* ================= calcul ================= */
function profile(p,h){return p==='res'?fRes(h):p==='ind'?fInd(h):p==='com'?fCom(h):p==='cool'?0.5+0.5*g(h,15,4):1}
function solve(){
 const h=(st.t/60)%24,R={ns:{},flow:{},xf:{},gndHot:false,lost:[]};
 const adj=new Map(),add=(a,b,o)=>{if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push([b,o]);adj.get(b).push([a,o])};
 for(const d of DEV)if(d.st)add(d.a,d.b,d);
 for(const t of TR)if(!st.F['x:'+t.id])add(t.hv,t.lv,t);
 for(const b in B)if(st.F['b:'+b]){/* bara cu defect: rămâne, protecția o deconectează */}
 // energizare
 const on=new Set(),q=[];
 for(const s of SRC)if(!st.F['r:'+s.k]){on.add(s.n);q.push(s.n)}
 while(q.length){const n=q.shift();for(const [m] of adj.get(n)||[]){if(m==='GND'){R.gndHot=true;continue}if(!on.has(m)){on.add(m);q.push(m)}}}
 // energizare dinspre surse, prin transformatoare doar de sus în jos
 const onDir=new Set(),q3=[];for(const s of SRC)if(!st.F['r:'+s.k]){onDir.add(s.n);q3.push(s.n)}
 while(q3.length){const n=q3.shift();for(const [m,o] of adj.get(n)||[]){if(m==='GND')continue;if(o.hv&&n!==o.hv)continue;if(!onDir.has(m)){onDir.add(m);q3.push(m)}}}
 R.back=[];for(const t of TR)if(on.has(t.hv)&&!onDir.has(t.hv)&&!st.F['x:'+t.id])R.back.push(t.id);
 const gnd=new Set(),q2=['GND'];gnd.add('GND');
 while(q2.length){const n=q2.shift();for(const [m,o] of adj.get(n)||[]){if(o.hv)continue;if(!gnd.has(m)){gnd.add(m);q2.push(m)}}}
 // componente (fără transformatoare)
 const comp={};let ci=0;
 const allN=new Set();for(const w of W)allN.add(w.n);for(const d of DEV){allN.add(d.a);if(d.b!=='GND')allN.add(d.b)}
 for(const n of allN){if(comp[n]!==undefined)continue;const s=[n];comp[n]=ci;while(s.length){const x=s.pop();for(const [m,o] of adj.get(x)||[]){if(o.hv||m==='GND')continue;if(comp[m]===undefined){comp[m]=ci;s.push(m)}}}ci++}
 R.comp=comp;
 // sarcini
 const cl={};const addL=(c,p,qq)=>{cl[c]=cl[c]||{p:0,q:0};cl[c].p+=p;cl[c].q+=qq};
 for(const L of LOAD){const p=on.has(L.n)?L.pk*profile(L.prof,h)*(L.sp?1:st.ld/100)*st.nz:0,qq=p*Math.tan(Math.acos(L.cos));R.flow[L.k]={p:-p,q:-qq};if(p)addL(comp[L.n],p,qq);if(!on.has(L.n)&&!L.sp)R.lost.push(L.name)}
 // transformatoare de jos în sus
 const order=['TSP','T1','AT1','AT2'];const feedCount={};
 for(const t of TR){if(onDir.has(t.hv)&&on.has(t.lv)&&!st.F['x:'+t.id]){const c=comp[t.lv];feedCount[c]=(feedCount[c]||0)+t.sn}}
 for(const id of order){const t=TR.find(x=>x.id===id),c=comp[t.lv],act=onDir.has(t.hv)&&on.has(t.lv)&&!st.F['x:'+t.id];
  let p=0,qq=0;if(act&&cl[c]){const sh=t.sn/feedCount[c];p=cl[c].p*sh;qq=cl[c].q*sh}
  const S=Math.hypot(p,qq),k=S/t.sn;const pl=t.sn*(0.0012+0.004*k*k);
  R.xf[id]={p,q:qq,ld:k*100,act};if(act){addL(comp[t.hv],p+pl,qq+t.sn*t.uk*k*k)}
  R.flow[t.cells[0]]={p:-(p+(act?pl:0)),q:-qq};R.flow[t.cells[1]]={p:p,q:qq};
 }
 // surse 220
 const srcAct={};for(const s of SRC)if(on.has(s.n)){const c=comp[s.n];srcAct[c]=(srcAct[c]||0)+1}
 for(const s of SRC){const c=comp[s.n];R.flow[s.k]=on.has(s.n)&&cl[c]?{p:cl[c].p/srcAct[c],q:cl[c].q/srcAct[c]}:{p:0,q:0}}
 R.imp=SRC.reduce((a,s)=>a+R.flow[s.k].p,0);
 // tensiuni pe componente
 const cu={};
 for(const s of SRC)if(on.has(s.n))cu[comp[s.n]]=st.u220-(cl[comp[s.n]]?.p||0)*0.004;
 const xfU=(id)=>{const t=TR.find(x=>x.id===id),r=R.xf[id];if(!r.act)return;const c1=comp[t.hv],c2=comp[t.lv],U1=cu[c1];if(!U1)return;
  const same=TR.filter(x=>R.xf[x.id]?.act&&comp[x.lv]===c2),sn=same.reduce((a,x)=>a+x.sn,0),tap=same.reduce((a,x)=>a+x.tap*x.sn,0)/sn,un=LV[t.lv2].un*(t.lv2==='04'?1:1.05);
  const U0=U1*t.rat*(1+tap*t.step),X=t.uk*U0*U0/sn,Rr=0.004*U0*U0/sn,P=cl[c2]?.p||0,Q=cl[c2]?.q||0;
  cu[c2]=U0-(P*Rr+Q*X)/U0;R.par=R.par||{};if(same.length>1&&same.some(x=>x.tap!==same[0].tap))R.par[c2]=same.map(x=>x.id)};
 xfU('AT1');xfU('AT2');xfU('T1');xfU('TSP');
 for(let it=0;it<2;it++)for(const t of TR){const ch=comp[t.hv],cl2=comp[t.lv];if(on.has(t.hv)&&cu[ch]===undefined&&cu[cl2]!==undefined&&!st.F['x:'+t.id])cu[ch]=cu[cl2]/(t.rat*(1+t.tap*t.step))}
 for(const n of allN){const l=lvl(n);R.ns[n]={on:on.has(n),gnd:gnd.has(n)&&!on.has(n),U:on.has(n)?(cu[comp[n]]||0):0,l}}
 // fluxuri pe celule: întrerupător deschis = 0
 for(const k in CELLS){const c=CELLS[k];const qd=c.devs.find(d=>d.t==='Q');if(qd&&!qd.st)R.flow[k]={p:0,q:0}}
 // cuple: din bilanțul barelor
 const net={};for(const id in B)net[id]=0;
 for(const k in CELLS){const c=CELLS[k];if(!R.flow[k]||c.type==='ct'||c.type==='cl'||c.type==='cm')continue;const sb=c.devs.filter(d=>d.bus&&d.st);if(sb.length)net[sb[0].bus]+=R.flow[k].p}
 const edges=[];for(const k in CELLS){const c=CELLS[k];if(c.type==='ct'||c.type==='cl'){if(c.devs.every(d=>d.st))edges.push({k,a:c.a,b:c.b})}else{const sb=c.devs.filter(d=>d.bus&&d.st);if(sb.length===2)edges.push({k:null,a:sb[0].bus,b:sb[1].bus})}}
 const seen=new Set();
 const dfs=(b,from)=>{seen.add(b);let s=net[b];for(const e of edges){const o=e.a===b?e.b:e.b===b?e.a:null;if(!o||seen.has(o))continue;const sub=dfs(o,e);if(e.k)R.flow[e.k]={p:e.a===b?-sub:sub,q:0};s+=sub}return s};
 for(const id in B)if(!seen.has(id))dfs(id,null);
 for(const k in CELLS){const c=CELLS[k];if((c.type==='ct'||c.type==='cl')&&!R.flow[k])R.flow[k]={p:0,q:0}}
 return R;
}
const cellU=(R,k)=>{const c=CELLS[k];const ns=R.ns[c.l]||R.ns[c.j]||R.ns[B[c.a]?.n];return ns&&ns.U?ns.U:LV[c.lv].un};
const cellI=(R,k)=>{const fl=R.flow[k];if(!fl)return 0;const U=cellU(R,k);return Math.hypot(fl.p,fl.q)/(Math.sqrt(3)*U)*1000};

/* ================= jurnal, alarme ================= */
function log(m,cls){st.logs.unshift([st.t,m,cls||'']);if(st.logs.length>120)st.logs.pop();renderLog()}
function trip(id,why){const d=D(id);if(d&&d.st){d.st=0;log(why,'b');return true}return false}
const qOf=k=>CELLS[k].devs.find(d=>d.t==='Q');
function barCells(bid){return Object.values(CELLS).filter(c=>c.devs.some(d=>d.bus===bid&&d.st)&&qOf(c.k))}
function pdb(bid,why){log('Busbar differential protection (87B) operated on '+B[bid].name+': '+why,'b');for(const c of barCells(bid))trip(qOf(c.k).id,'87B: tripped '+c.name+'.')}

const FAULTS=[
 {k:'l:LN',n:'Short circuit on OHL 220 kV North',cell:'LN',rar:1},{k:'l:LS',n:'Short circuit on OHL 220 kV South',cell:'LS',rar:1},
 {k:'r:LN',n:'220 kV North line disconnected at the remote end',d:'The line loses supply; the substation is fed only via OHL South.'},{k:'r:LS',n:'220 kV South line disconnected at the remote end',d:'The line loses supply; the substation is fed only via OHL North.'},
 {k:'x:AT1',n:'Internal fault in AT1',d:'Differential protection (87T) trips both breakers of AT1.'},
 {k:'x:AT2',n:'Internal fault in AT2',d:'Differential protection (87T) trips both breakers of AT2.'},
 {k:'b:B1B',n:'Short circuit on 110 kV bus 1B',d:'Busbar protection (87B) trips all bays connected to bus 1B, including the bus section coupler.'},
 {k:'l:LE',n:'Short circuit on OHL 110 kV City East',cell:'LE',rar:1},{k:'l:LI',n:'Short circuit on OHL 110 kV Industrial Zone',cell:'LI',rar:1},
 {k:'l:LE+drri',n:'Fault on OHL 110 kV City East + breaker failure',cell:'LE',drri:1,d:'The line breaker does not open. After ~0.2 s, breaker failure protection (50BF) trips all bays on the busbar the line is connected to.'},
 {k:'l:F3',n:'Short circuit on OHL 20 kV Village 2',cell:'F3',rar:1},
 {k:'x:TSP',n:'Fault in the auxiliary transformer',d:'The 0.4 kV busbar loses supply; protection and controls run from the 220 V DC battery.'},
];
function faultInfo(x){return x.d||(x.rar?'Line protection trips the breaker. Auto-reclose tries to reclose after 1 min.':'')}
function applyFault(x,perm){
 st.F[x.k]={perm,cell:x.cell};log('Fault: '+x.n+(x.cell?(perm?' (permanent)':' (transient)'):'')+'.','b');
 if(x.cell){
  const q=qOf(x.cell);
  if(x.drri){const sb=CELLS[x.cell].devs.find(d=>d.bus&&d.st);log('Breaker failure at '+CELLS[x.cell].name+'!','b');if(sb){log('Breaker failure protection (50BF) operates on '+B[sb.bus].name+'.','b');for(const c of barCells(sb.bus))if(c.k!==x.cell)trip(qOf(c.k).id,'50BF: tripped '+c.name+'.')}}
  else if(trip(q.id,'Line protection tripped '+CELLS[x.cell].name+'.')&&x.rar)st.rar[x.cell]=1;
 }
 if(x.k.startsWith('x:')){const t=TR.find(t=>'x:'+t.id===x.k);for(const k of t.cells)trip(qOf(k).id,'Differential protection '+t.id+': tripped '+CELLS[k].name+'.')}
 if(x.k==='b:B1B')pdb('B1B','short circuit on the busbar.');
}
function clearFault(k,man){const x=FAULTS.find(x=>x.k===k),old=st.F[k];delete st.F[k];
 if(k.startsWith('r:')&&solve().gndHot){st.F[k]=old;const m='Line '+CELLS[k.slice(2)].name+' is earthed in the substation. Open the earthing switch first, then ask for the line to be re-energised from the remote end.';log('Refused: '+m,'w');toast(m);return false}
log((man?'Fault removed by the crew: ':'Fault gone: ')+(x?x.n:k)+'. Restore it manually.','');renderFaults()}

function alarms(R){
 const a=[];
 for(const id in B){const ns=R.ns[B[id].n],l=B[id].lv;if(!ns.on){if(id!=='B2'||D('CT1.Q').st)a.push(['w',B[id].name+' de-energised'])}else{const o=outL(l,ns.U),v=l==='04'?f(ns.U*1000,0)+' V':f(ns.U,l==='20'?2:1)+' kV';if(o<0)a.push(['b','Low voltage on '+B[id].name+': '+v]);else if(o>0)a.push(['b','High voltage on '+B[id].name+': '+v])}}
 for(const L of LOAD)if(!R.ns[L.n].on&&!L.sp)a.push(['b',L.name+' de-energised (customers without supply)']);
 for(const t of TR){const r=R.xf[t.id];if(r?.act){if(r.ld>100)a.push(['b',t.id+' overloaded: '+f(r.ld,0)+' %']);else if(r.ld>90)a.push(['w',t.id+' loaded at '+f(r.ld,0)+' %'])}}
 if(R.par)for(const c in R.par)a.push(['w','Different taps on '+R.par[c].join(' and ')+' in parallel: circulating currents appear']);
 for(const id of R.back)a.push(['w',id+' is back-fed from its lower side only: running at no load, energised on both sides']);
 if(!R.ns[B.D.n].on)a.push(['b','Loss of AC auxiliary supply: running on battery ('+f(st.bat,0)+' %)']);
 if(st.bat<20)a.push(['b','220 V DC battery almost flat!']);
 for(const k in st.F){const x=FAULTS.find(x=>x.k===k);if(x)a.push(['b','Active fault: '+x.n])}
 for(const d of DEV)if(d.t==='E'&&d.st)a.push(['i','Earthed: '+(d.role==='B'?B[d.bar].name:CELLS[d.cell].name)+' ('+d.lab+')']);
 if(!st.il)a.push(['w','Interlocks are disabled (training mode)']);
 return a;
}

/* ================= manevre & interblocaje ================= */
const series=d=>{const c=CELLS[d.cell];return c.devs.find(x=>x.t==='Q')};
function barsLinked(b1,b2,excl){
 const adj=new Map(),add=(a,b)=>{if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a)};
 for(const d of DEV)if(d.st&&d.t!=='E'&&!excl.includes(d))add(d.a,d.b);
 const s=[B[b1].n],seen=new Set(s);while(s.length){const n=s.pop();if(n===B[b2].n)return true;for(const m of adj.get(n)||[])if(!seen.has(m)){seen.add(m);s.push(m)}}return false;
}
function check(d){
 const to=d.st?0:1,c=CELLS[d.cell];
 if(d.t==='S'){
  const q=series(d);
  if(q&&q.st){
   if(d.bus&&c.type!=='ct'&&c.type!=='cl'){const other=c.devs.find(x=>x.bus&&x!==d);if(other&&other.st&&barsLinked(d.bus,other.bus,c.devs.filter(x=>x.bus)))return {ok:1,note:'Bus transfer without interruption: the busbars are coupled, so the disconnectors do not break current.'}}
   return {ok:0,why:'A disconnector must not be operated with breaker '+c.name+' closed: an electric arc would form. Open the breaker first.',arc:1};
  }
 }
 if(to===1&&d.t!=='E'){d.st=1;const R=solve();d.st=0;if(R.gndHot)return {ok:0,why:'This would energise an earthed section (earthing switch closed). Open the earthing switch first.',gnd:1}}
 if(to===1&&d.t==='E'){const R=st.R||solve();const n=d.a;if(R.ns[n]?.on)return {ok:0,why:'The section is live! The earthing switch is closed only after the surrounding devices are open and the absence of voltage has been verified.',gnd:1};
  const sl=c.devs.find(x=>x.id.endsWith('.SL')),qq=c.devs.find(x=>x.t==='Q'),sbs=c.devs.filter(x=>x.bus&&x.t==='S');
  if(d.role==='L'){if(sl&&sl.st)return {ok:0,why:'First open disconnector '+sl.lab+' of the bay: the earthing switch closes only with the disconnector open.'};if(!sl&&qq&&qq.st)return {ok:0,why:'First open the bay breaker.'}}
  if(d.role==='CB'){if(qq.st||sbs.some(x=>x.st))return {ok:0,why:'ES-CB earths the section between the busbar disconnectors and the breaker: the breaker, SB1 and SB2 must be opened first.'}}
  if(d.role==='CQ'){if(qq.st||sl.st)return {ok:0,why:d.lab+' earths the section between the breaker and '+sl.lab+': the breaker and '+sl.lab+'.'}}
  if(d.role==='CT'){if(c.devs.some(x=>x.t!=='E'&&x.st))return {ok:0,why:'First open the coupler breaker and disconnectors.'}}
  if(d.role==='B'){if(DEV.some(x=>x.bus===d.bar&&x.st&&x.t==='S'&&CELLS[x.cell].type!=='cm'))return {ok:0,why:'The busbar earthing switch closes only with the busbar fully de-energised: all disconnectors connected to '+B[d.bar].name+' must be open.'}}}
 return {ok:1};
}
function exec(d){
 const r=check(d),name=CELLS[d.cell].name+' · '+d.lab,act=d.st?'open':'close';
 if(!r.ok&&st.il){log('Command refused ('+act+' '+name+'). Interlock: '+r.why,'w');toast('Interlock: '+r.why);return}
 d.st=d.st?0:1;log('Command: '+act+' '+name+(r.note?'. '+r.note:'')+'.','');
 if(!r.ok){
  if(r.arc){toast('Electric arc at '+name+'!');log('ELECTRIC ARC at '+name+'!','b');if(d.bus)pdb(d.bus,'electric arc at disconnector '+d.lab+' of bay '+CELLS[d.cell].name+'.');else trip(series(d).id,'Protection tripped '+CELLS[d.cell].name+' after the electric arc.')}
 }
 shortCheck(name);
 // RAR: dacă operatorul închide, anulăm reanclanșarea
 if(d.t==='Q'&&d.st)delete st.rar[d.cell];
 // închidere pe defect
 if(d.t==='Q'&&d.st){for(const k in st.F){const F=st.F[k];if(F.cell===d.cell){trip(d.id,'Closing onto a fault: '+CELLS[d.cell].name+' trips again.')}}
  for(const k in st.F)if(k.startsWith('b:')){const bid=k.slice(2);if(barCells(bid).some(c=>c.k===d.cell))trip(d.id,'Closing onto the faulted busbar: trip.')}
  for(const t of TR)if(st.F['x:'+t.id]&&t.cells.includes(d.cell))trip(d.id,'Closing onto the faulted transformer: trip.')}
 st.R=solve();upd();
}
function shortCheck(name){
 let R=solve(),n=0;
 while(R.gndHot&&n++<10){
  if(n===1){log('SHORT CIRCUIT TO EARTH after operating '+name+'!','b');toast('Short circuit to earth! Protection trips.')}
  // zona defectului: de la CLP-urile închise pe porțiuni sub tensiune, prin separatoare și transformatoare, până la primele întrerupătoare
  const adj=new Map(),add=(a,b,o)=>{if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push([b,o]);adj.get(b).push([a,o])};
  for(const d of DEV)if(d.st&&d.t!=='E')add(d.a,d.b,d);for(const t of TR)if(!st.F['x:'+t.id])add(t.hv,t.lv,t);
  const start=DEV.filter(d=>d.t==='E'&&d.st&&R.ns[d.a]?.on).map(d=>d.a),seen=new Set(start),q=[...start],trips=new Set();
  while(q.length){const x=q.shift();for(const [m,o] of adj.get(x)||[]){if(o.t==='Q'){trips.add(o);continue}if(!seen.has(m)){seen.add(m);q.push(m)}}}
  let any=false;
  for(const d of trips)if(d.st){d.st=0;any=true;log('Protection tripped '+CELLS[d.cell].name+'.','b')}
  for(const sr of SRC)if(seen.has(sr.n)&&!st.F['r:'+sr.k]){st.F['r:'+sr.k]={perm:true};any=true;log('Protection at the remote end disconnected '+sr.name+' (the short circuit was also fed from there).','b');renderFaults()}
  if(!any)break;R=solve();
 }
 st.R=R;
}

/* ================= pas de simulare ================= */
st.nz=1;
function step(dt){
 st.t+=dt;st.nz=Math.min(1.08,Math.max(0.92,st.nz+(Math.random()-0.5)*0.03*Math.sqrt(dt/5)));
 // RAR
 for(const k in st.rar){st.rar[k]+=dt;if(st.rar[k]>=1){delete st.rar[k];const fk=Object.keys(st.F).find(x=>st.F[x].cell===k);const q=qOf(k);
  if(fk&&!st.F[fk].perm){delete st.F[fk];renderFaults();q.st=1;log('Auto-reclose successful: '+CELLS[k].name+' reclosed, the fault was transient.','')}
  else{q.st=1;log('Auto-reclose: reclosing '+CELLS[k].name+'...','');q.st=0;log('Auto-reclose failed: permanent fault, final trip of '+CELLS[k].name+'.','b')}}}
 let R=solve();
 // ART pe T1
 const T1=TR.find(t=>t.id==='T1');st.tm.art=(st.tm.art||0)+dt;
 if(st.art&&R.ns[B.C.n].on&&st.tm.art>=2){st.tm.art=0;const U=R.ns[B.C.n].U;if(U<20.5&&T1.tap<T1.taps){T1.tap++;log('AVR: T1 tap → '+(T1.tap>0?'+':'')+T1.tap+' (20 kV voltage '+f(U,2)+' kV).','');R=solve()}else if(U>21.1&&T1.tap>-T1.taps){T1.tap--;log('AVR: T1 tap → '+(T1.tap>0?'+':'')+T1.tap+' (20 kV voltage '+f(U,2)+' kV).','');R=solve()}}
 // suprasarcini transformatoare
 for(const t of TR){const r=R.xf[t.id],k='ol'+t.id;st.tm[k]=r?.act&&r.ld>120?(st.tm[k]||0)+dt:0;if(st.tm[k]>20){st.tm[k]=0;for(const c of t.cells)trip(qOf(c).id,'Overload protection '+t.id+': tripped '+CELLS[c].name+'.');R=solve()}}
 // baterie
 if(!R.ns[B.D.n].on)st.bat=Math.max(0,st.bat-dt/2.4);else st.bat=Math.min(100,st.bat+dt/1.2);
 st.R=R;
 // exercițiu: consumatori pierduți
 // jurnal alarme noi
 const now={};for(const [lv,m] of alarms(R)){const k=m.split(':')[0];if(lv==='b'&&!st.last[k])log('Alarm: '+m,'b');now[k]=lv}
 st.last=now;
 const H=st.hist;if(!H.length||st.t-H[H.length-1].t>=2){H.push({t:st.t,u:{A1:pu(R,'A1'),B1A:pu(R,'B1A'),B1B:pu(R,'B1B'),B2:pu(R,'B2'),C:pu(R,'C')},l:{AT1:R.xf.AT1.act?R.xf.AT1.ld:null,AT2:R.xf.AT2.act?R.xf.AT2.ld:null,T1:R.xf.T1.act?R.xf.T1.ld:null}});while(H[0].t<st.t-1440)H.shift()}
}
const pu=(R,b)=>{const n=R.ns[B[b].n];return n.on?n.U/LV[B[b].lv].un*100:null};

/* ================= desen ================= */
const sv=$('#stsv'),vp=$('#stvp');
function build(){
 const w=W.map(x=>`<path class="w${x.cls?' '+x.cls:''}" data-n="${x.n}" d="${x.d}"/>`).join('');
 const dv=DEV.map(d=>{
  const lab=`<text class="dlab" x="${d.t==='E'?0:-10}" y="${d.t==='E'?-10:4}" text-anchor="${d.t==='E'?'middle':'end'}">${d.lab}</text>`;
  if(d.t==='Q')return `<g class="dv q" id="d-${d.id.replace('.','_')}" data-d="${d.id}" transform="translate(${d.x},${d.y})"><rect class="hit" x="-14" y="-14" width="28" height="28"/><rect class="k" x="-7" y="-7" width="14" height="14" rx="1.5"/><path class="o" d="M-7 7L7 -7"/>${lab}</g>`;
  if(d.t==='S')return `<g class="dv s" id="d-${d.id.replace('.','_')}" data-d="${d.id}" transform="translate(${d.x},${d.y})"><rect class="hit" x="-13" y="-13" width="26" height="26"/><circle class="k" r="6.5"/><path class="o" d="M-5 5L5 -5"/>${lab}</g>`;
  return `<g class="dv e" id="d-${d.id.replace('.','_')}" data-d="${d.id}" transform="translate(${d.x},${d.y})"><rect class="hit" x="-12" y="-12" width="24" height="34"/><circle class="k" r="5.5"/><path class="o" d="M-4 4L4 -4"/><path class="gs" d="M0 5.5V12M-6 12H6M-4 15H4M-2 18H2"/>${d.lab!=='ES'?`<text class="dlab elab2" x="${d.x<(CELLS[d.cell].x??d.x)?-8:8}" y="-7" text-anchor="${d.x<(CELLS[d.cell].x??d.x)?'end':'start'}">${d.lab}</text>`:''}</g>`;
 }).join('');
 const tx=TXT.map(t=>`<text class="${t.c||''}" ${t.id?`id="${t.id}"`:''} x="${t.x}" y="${t.y}" text-anchor="${t.a||'start'}">${esc(t.s)}</text>`).join('');
 vp.innerHTML=w+SYM.join('')+dv+tx+`<g id="stbat" transform="translate(640 1180)"><rect x="-60" y="-14" width="120" height="26" rx="5" class="batb"/><rect id="batl" x="-57" y="-11" width="114" height="20" rx="3"/><text id="batt" x="0" y="4" text-anchor="middle" class="batx">220 V DC battery</text></g>
 <g class="info" transform="translate(40 380)"><text class="ttl" y="0">Transformer substation</text><text class="ttl" y="22">220/110/20 kV</text><text class="sub" y="44">Normal operating diagram</text><text class="sub" y="62">(invented substation, for education)</text></g>`;
}
function upd(){
 const R=st.R||(st.R=solve());
 for(const el of vp.querySelectorAll('[data-n]')){const n=R.ns[el.dataset.n];if(!n)continue;el.style.setProperty('--c',n.on?LV[n.l].c:n.gnd?'var(--gnd)':'var(--dead)');el.classList.toggle('gd',!!n.gnd)}
 for(const d of DEV){const el=$('#d-'+d.id.replace('.','_'));if(!el)continue;const a=R.ns[d.a],b=d.b==='GND'?null:R.ns[d.b];
  const c=(a&&a.on)||(b&&b.on)?LV[(a&&a.on?a:b).l].c:(a&&a.gnd)||(b&&b.gnd)||(d.t==='E'&&d.st)?'var(--gnd)':'var(--dead)';
  el.style.setProperty('--c',c);el.classList.toggle('cl',!!d.st);el.classList.toggle('sel',st.sel===d.id)}
 for(const t of TR){const el=$('#x-'+t.id),r=R.xf[t.id],a=R.ns[t.hv],b=R.ns[t.lv];el.style.setProperty('--c1',a.on?LV[t.lv1].c:'var(--dead)');el.style.setProperty('--c2',b.on?LV[t.lv2].c:'var(--dead)');
  const tx=$('#xt-'+t.id);tx.textContent=(r.act?f(r.ld,0)+' %':R.back.includes(t.id)?'back-fed, no load':'disconnected')+' · tap '+(t.tap>0?'+':'')+t.tap+(t.id==='T1'&&st.art?' (AVR)':'');tx.classList.toggle('bad',r.act&&r.ld>100)}
 for(const id in B){const n=R.ns[B[id].n],el=$('#u-'+id);el.textContent=n.on?(B[id].lv==='04'?f(n.U*1000,0)+' V':f(n.U,B[id].lv==='20'?2:1)+' kV'):'0 kV';el.classList.toggle('bad',n.on&&outL(B[id].lv,n.U)!==0)}
 for(const k in CELLS){const el=$('#m-'+k);if(!el)continue;const fl=R.flow[k],c=CELLS[k];
  if(c.type==='ct'||c.type==='cl'){const q=qOf(k),en=R.ns[B[c.a].n].on||R.ns[B[c.b].n].on;el.textContent=!q.st?'open':!en?'de-energised':f(Math.abs(fl.p),1)+' MW · '+f(cellI(R,k),0)+' A';el.classList.toggle('bad',false);continue}
  const on=R.ns[c.l]?.on;
  el.textContent=!on?'de-energised':c.lv==='04'?f(-fl.p*1000,0)+' kW':f(Math.abs(fl.p),1)+' MW · '+f(cellI(R,k),0)+' A';el.classList.toggle('bad',!on)}
 const bl=$('#batl');bl.setAttribute('width',Math.max(0,114*st.bat/100));bl.style.fill=st.bat<20?'var(--bad)':R.ns[B.D.n].on?'var(--pv)':'var(--warn)';
 $('#batt').textContent='220 V DC battery · '+f(st.bat,0)+' %'+(R.ns[B.D.n].on?'':' ↓');
 $('#sttime').textContent='Day '+(Math.floor(st.t/1440)+1)+' · '+hhmm(st.t);
 $('#stfreq').textContent=f(50+(Math.random()-0.5)*0.03,2)+' Hz';
 $('#stalist').innerHTML=(A=>A.length?A.map(([l,m])=>`<li class="${l==='b'?'':l==='i'?'ok':'w'}">${esc(m)}</li>`).join(''):'<li class="ok">Everything within normal limits.</li>')(alarms(R));
 $('#stimp').textContent=f(R.imp,1)+' MW';
 sheet();exUpd();
}

/* ---- panou de comandă (selectare → execuție) ---- */
const TN={Q:'Circuit breaker',S:'Disconnector',E:'Earthing switch (ES)'};
const EN={L:'after the line / transformer disconnector',CB:'between the busbar disconnectors and the breaker',CQ:'between the breaker and the line / transformer disconnector',CT:'between the busbar disconnector and the coupler breaker',B:'on the busbar'};
const SN={SB1:'bus 1 disconnector',SB2:'bus 2 disconnector',SL:'line disconnector',ST:'transformer disconnector',S1A:'disconnector to bus 1A',S1B:'disconnector to bus 1B',S:'busbar disconnector'};
function sheet(){
 const el=$('#stsheet');const d=st.sel&&D(st.sel);
 if(!d){el.hidden=true;return}
 el.hidden=false;const r=check(d),c=CELLS[d.cell];
 $('#shn').textContent=c.name+' · '+d.lab;
 $('#sht').textContent=(d.t==='S'?'Disconnector ('+(SN[d.lab]||'disconnector')+')':d.t==='E'?'ES '+(EN[d.role]||''):TN[d.t])+' · now '+(d.st?'CLOSED':'OPEN');
 const b=$('#shx');b.textContent=d.st?'Open':'Close';
 $('#shw').textContent=r.ok?(r.note||''):(st.il?'Blocked by interlock: ':'Warning, no interlocks: ')+r.why;
 $('#shw').className=r.ok?'shok':'shno';b.disabled=!r.ok&&st.il;
}
$('#shx').addEventListener('click',()=>{const d=st.sel&&D(st.sel);if(d){exec(d)}});
$('#shc').addEventListener('click',()=>{st.sel=null;upd()});

/* ---- zoom & pan ---- */
const view={z:0.5,tx:0,ty:0};let drag=null,pinch=null;const pts=new Map();
const apply=()=>vp.setAttribute('transform',`translate(${view.tx} ${view.ty}) scale(${view.z})`);
function fit(first){const r=sv.getBoundingClientRect();if(!r.width)return;
 if(first&&r.width<640){const z=r.width/690;view.z=z;view.tx=-30*z;view.ty=96-40*z;apply();return}const z=Math.min(r.width/1230,r.height/1270);view.z=z;view.tx=(r.width-1230*z)/2+4*z;view.ty=(r.height-1270*z)/2+20*z;apply()}
function zoom(k,cx,cy){const r=sv.getBoundingClientRect();cx=cx??r.width/2;cy=cy??r.height/2;const z=Math.min(4,Math.max(0.2,view.z*k));view.tx=cx-(cx-view.tx)*z/view.z;view.ty=cy-(cy-view.ty)*z/view.z;view.z=z;apply()}
const hideHint=()=>$('#sthint')?.classList.add('off');
sv.addEventListener('pointerdown',e=>{hideHint();pts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{sv.setPointerCapture(e.pointerId)}catch(_){}
 if(pts.size===2){const [a,b]=[...pts.values()];drag=null;pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:view.z,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,tx:view.tx,ty:view.ty};return}
 drag={sx:e.clientX,sy:e.clientY,tx:view.tx,ty:view.ty,m:false,d:e.target.closest('[data-d]')?.dataset.d}});
sv.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch&&pts.size===2){const [a,b]=[...pts.values()],r=sv.getBoundingClientRect(),z=Math.min(4,Math.max(0.2,pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d)),cx=(a.x+b.x)/2-r.left,cy=(a.y+b.y)/2-r.top,wx=(pinch.cx-r.left-pinch.tx)/pinch.z,wy=(pinch.cy-r.top-pinch.ty)/pinch.z;view.z=z;view.tx=cx-wx*z;view.ty=cy-wy*z;apply();return}
 if(!drag)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;if(!drag.m&&Math.hypot(dx,dy)<(e.pointerType==='mouse'?5:10))return;drag.m=true;view.tx=drag.tx+dx;view.ty=drag.ty+dy;apply()});
sv.addEventListener('pointerup',e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;const d=drag;drag=null;if(!d||d.m)return;st.sel=d.d||null;upd()});
for(const ev of ['touchstart','touchmove'])sv.addEventListener(ev,e=>{if(e.cancelable)e.preventDefault()},{passive:false});
for(const ev of ['gesturestart','gesturechange'])sv.addEventListener(ev,e=>e.preventDefault());
sv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);pinch=null;drag=null});
sv.addEventListener('wheel',e=>{e.preventDefault();const r=sv.getBoundingClientRect();zoom(Math.exp(-e.deltaY*0.0015),e.clientX-r.left,e.clientY-r.top)},{passive:false});
$('#stzin').addEventListener('click',()=>{hideHint();zoom(1.3)});$('#stzout').addEventListener('click',()=>zoom(1/1.3));$('#stfit').addEventListener('click',()=>{hideHint();fit()});

/* ---- controale ---- */
const toast=m=>{const t=$('#sttoast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),3600)};
$('#stplay').addEventListener('click',e=>{st.run=!st.run;if(st.run)st.started=true;window.runBtn(e.currentTarget,st.run,st.started)});
$$('.stsp').forEach(b=>b.addEventListener('click',()=>{st.speed=+b.dataset.v;$$('.stsp').forEach(x=>x.classList.toggle('on',x===b))}));
$('#stil').addEventListener('change',e=>{st.il=e.target.checked;log(st.il?'Interlocks have been re-enabled.':'Interlocks have been disabled (training mode).','w');upd()});
$('#start').addEventListener('change',e=>{st.art=e.target.checked;log('AVR on T1 '+(st.art?'on':'off')+'.','');upd()});
const P=[['u220','220 kV grid voltage','kV',200,245,0.5,1],['ld','Load (relative to normal)','%',50,160,5,0]];
$('#stpar').innerHTML=P.map(([k,l,u,mn,mx,s,d])=>`<label class="pr"><span>${l}</span><output id="sto-${k}">${f(st[k],d)} ${u}</output><input type="range" id="stp-${k}" min="${mn}" max="${mx}" step="${s}" value="${st[k]}"></label>`).join('')+
 TR.map(t=>`<div class="tapr"><span>Tap ${t.id} <small>(±${t.taps} × ${f(t.step*100,2)} %)</small></span><button data-tp="${t.id}" data-v="-1" aria-label="Lower tap ${t.id}">−</button><b id="tp-${t.id}"></b><button data-tp="${t.id}" data-v="1" aria-label="Raise tap ${t.id}">+</button></div>`).join('');
for(const [k,,u,,,,d] of P)$('#stp-'+k).addEventListener('input',e=>{st[k]=+e.target.value;$('#sto-'+k).textContent=f(st[k],d)+' '+u;st.R=solve();upd()});
const tapShow=()=>{for(const t of TR)$('#tp-'+t.id).textContent=(t.tap>0?'+':'')+t.tap};
$('#stpar').addEventListener('click',e=>{const b=e.target.closest('[data-tp]');if(!b)return;const t=TR.find(x=>x.id===b.dataset.tp);if(t.id==='T1'&&st.art){toast('AVR controls the T1 taps. Turn AVR off to change them manually.');return}
 const n=t.tap+ +b.dataset.v;if(Math.abs(n)>t.taps)return;t.tap=n;log('Command: tap '+t.id+' → '+(n>0?'+':'')+n+'.','');tapShow();st.R=solve();upd()});
$('#streset').addEventListener('click',()=>{normal();st.F={};st.rar={};st.tm={};st.hist=[];st.logs=[];st.last={};st.bat=100;st.t=0;st.ex=null;st.sel=null;renderFaults();exRender();log('The substation has been returned to its normal configuration. The simulation starts from day 1, 00:00.','');step(0);tapShow();upd()});
$('#stnorm').addEventListener('click',()=>{normal();st.F={};st.rar={};renderFaults();log('All devices have been returned to their normal-configuration positions.','');tapShow();st.R=solve();upd()});

/* ---- defecte ---- */
function renderFaults(){const L=Object.keys(st.F);$('#stfbox').hidden=!L.length;$('#stflist').innerHTML=L.map(k=>{const x=FAULTS.find(x=>x.k===k);return `<li><span>${esc(x?x.n:k)}<small>${st.F[k].perm===false?'transient':'stays until you clear it'}</small></span><button data-r="${k}">Clear</button></li>`}).join('')}
$('#stflist').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b){clearFault(b.dataset.r,1);st.R=solve();upd()}});
$('#stfault').addEventListener('click',()=>{$('#stfopts').innerHTML=FAULTS.map(x=>`<label class="fc"><input type="checkbox" value="${x.k}"${st.F[x.k]?' checked disabled':''}><b>${esc(x.n)}</b><small>${esc(faultInfo(x))}</small></label>`).join('');$('#stdlg').hidden=false});
$('#stdno').addEventListener('click',()=>{$('#stdlg').hidden=true});
$('#stdlg').addEventListener('click',e=>{if(e.target.id==='stdlg')$('#stdlg').hidden=true});
$('#stdok').addEventListener('click',()=>{const perm=$('#stperm').checked;for(const i of $$('#stfopts input:checked:not(:disabled)')){const x=FAULTS.find(x=>x.k===i.value);applyFault(x,x.rar||x.drri?perm:true)}$('#stdlg').hidden=true;renderFaults();st.R=solve();upd()});
function renderLog(){$('#stlog').innerHTML=st.logs.length?st.logs.map(([t,m,c])=>`<li class="${c}"><time>D${Math.floor(t/1440)+1} ${hhmm(t)}</time>${esc(m)}</li>`).join(''):'<li>No events yet.</li>'}

/* ---- exerciții ---- */
const on=(id)=>D(id).st===1,off=id=>D(id).st===0;
const live=n=>st.R&&st.R.ns[n]?.on;
const EX=[
 {n:'Transfer OHL 110 kV City East from bus 1A to bus 2, without interruption',
  intro:'The 110 kV bus 2 is held in reserve. You move the line onto it without the city losing supply.',
  steps:[['Close the breaker of the 110 kV bus coupler (its disconnectors are already closed). Bus 2 becomes live at the same potential as bus 1A.',()=>on('CT1.Q')&&on('CT1.SB1')&&on('CT1.SB2')],['On OHL 110 kV City East close SB2 (the disconnector to bus 2). This is allowed with the breaker closed, because the busbars are coupled.',()=>on('LE.SB2')],['On OHL 110 kV City East open SB1.',()=>off('LE.SB1')&&on('LE.SB2')],['Leave the coupler closed: bus 2 has no other supply.',()=>off('LE.SB1')&&on('LE.SB2')&&on('CT1.Q')]],
  done:()=>off('LE.SB1')&&on('LE.SB2')&&on('LE.Q')&&on('CT1.Q')&&live(LE.l)},
 {n:'Take AT1 out of service for maintenance',
  intro:'AT1 must be de-energised and earthed on both sides, without leaving any customers without supply. AT2 takes the whole load.',
  steps:[['Check the loading of AT2: it must be able to take the load (below 100 %).',()=>true],['Open the AT1 breaker on the 110 kV side.',()=>off('A1L.Q')],['Open the AT1 breaker on the 220 kV side.',()=>off('A1H.Q')],['Open the ST and SB disconnectors of both AT1 bays.',()=>off('A1L.SL')&&off('A1H.SL')&&off('A1L.SB1')&&off('A1L.SB2')&&off('A1H.SB1')&&off('A1H.SB2')],['Close the earthing switches on both sides of AT1.',()=>on('A1L.CLP')&&on('A1H.CLP')]],
  done:()=>on('A1L.CLP')&&on('A1H.CLP')&&!live(TR[0].hv)},
 {n:'Earth OHL 220 kV South for work',
  intro:'The crew has to work on the line. The line is de-energised and earthed in the substation. The substation stays supplied via OHL North. (The line is assumed to be already disconnected at the remote end.)',
  steps:[['Open the breaker of OHL 220 kV South.',()=>off('LS.Q')],['Open the line disconnector SL.',()=>off('LS.SL')],['Open the busbar disconnectors SB1 and SB2.',()=>off('LS.SB1')&&off('LS.SB2')],['Close the line earthing switch.',()=>on('LS.CLP')]],
  done:()=>on('LS.CLP')&&off('LS.SL')&&off('LS.Q'),pre:()=>{st.F['r:LS']={perm:true};log('Exercise setup: OHL 220 kV South has been disconnected at the remote end.','')}},
 {n:'Restore supply after a fault on bus 1B',
  intro:'A short circuit occurs on the 110 kV bus 1B. Busbar protection trips everything on it. Move the bays from 1B to bus 2 and restore supply to OHL Industrial Zone and OHL Village 1.',
  steps:[['Close the 110 kV bus coupler so that bus 2 is live.',()=>on('CT1.Q')&&live(B.B2.n)],['On OHL Industrial Zone: open SB1, close SB2, then close the breaker.',()=>off('LI.SB1')&&on('LI.SB2')&&on('LI.Q')&&live(LI.l)],['On OHL Village 1: the same.',()=>off('LL.SB1')&&on('LL.SB2')&&on('LL.Q')&&live(LL.l)],['(Optional) Also move AT2 to bus 2.',()=>off('A2L.SB1')&&on('A2L.SB2')&&on('A2L.Q')]],
  skipLost:1,done:()=>live(LI.l)&&live(LL.l),pre:()=>{applyFault(FAULTS.find(x=>x.k==='b:B1B'),true);renderFaults()}},
];
function exRender(){
 const el=$('#stex');
 if(!st.ex){el.innerHTML=`<p class="exi">Choose an exercise. The substation is returned to its normal configuration and you get the steps. Each step ticks itself off when you do it correctly.</p><div class="exl">${EX.map((x,i)=>`<button data-ex="${i}"><b>${i+1}.</b> ${esc(x.n)}</button>`).join('')}</div>`;return}
 const x=EX[st.ex.i];
 el.innerHTML=`<h3>${esc(x.n)}</h3><p class="exi">${esc(x.intro)}</p><ol class="exs" id="exsteps">${x.steps.map(s=>`<li>${esc(s[0])}</li>`).join('')}</ol><p id="exres" class="exr"></p><div class="acts"><button id="exstop">Close the exercise</button></div>`;
 exUpd();
}
function exUpd(){
 if(!st.ex)return;const x=EX[st.ex.i],li=$$('#exsteps li');
 if(st.R&&st.R.lost.length&&!st.exLost&&!st.ex.fin&&!x.skipLost){st.exLost=true;log('Exercise: '+st.R.lost[0]+' lost supply during the switching.','w')}
 x.steps.forEach((s,i)=>{st.ex.done[i]=st.ex.done[i]||s[1]();li[i]?.classList.toggle('ok',st.ex.done[i])});
 const fin=x.done();const r=$('#exres');if(!r)return;
 if(fin&&!st.ex.fin){st.ex.fin=true;log('Exercise finished: '+x.n+(st.exLost?' (but a customer lost supply along the way).':' — no interruptions.'),st.exLost?'w':'')}
 r.textContent=st.ex.fin?(st.exLost?'Done, but a customer lost supply along the way. Try again, in a different order.':'Exercise passed! You did the switching without leaving any customers without supply.'):(st.exLost?'Warning: a customer has lost supply.':'');
 r.className='exr'+(st.ex.fin&&!st.exLost?' good':st.exLost?' bad':'');
}
$('#stex').addEventListener('click',e=>{const b=e.target.closest('[data-ex]');
 if(b){const i=+b.dataset.ex;normal();st.F={};st.rar={};renderFaults();st.il=true;$('#stil').checked=true;st.ex={i,done:[],fin:false};st.exLost=false;st.sel=null;EX[i].pre?.();st.R=solve();log('Exercise started: '+EX[i].n+'.','');exRender();upd();$('#stsv').scrollIntoView({block:'nearest'});return}
 if(e.target.id==='exstop'){st.ex=null;exRender()}});

/* ---- grafice ---- */
function chart(c,series,lo,hi,lims){
 const w=c.clientWidth,h=c.clientHeight,dpr=window.devicePixelRatio||1;if(!w)return;c.width=w*dpr;c.height=h*dpr;const x=c.getContext('2d');x.scale(dpr,dpr);
 const ink=getComputedStyle(c).color,L=40,Wd=w-46,T=8,H=h-30,t0=st.t-1440,X=v=>L+(v-t0)/1440*Wd,Y=v=>T+H-(v-lo)/(hi-lo)*H;
 x.font='12px Barlow,sans-serif';x.fillStyle=ink;x.strokeStyle=ink;
 for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,yy=Y(v);x.globalAlpha=.12;x.beginPath();x.moveTo(L,yy);x.lineTo(L+Wd,yy);x.stroke();x.globalAlpha=.7;x.textAlign='right';x.fillText(f(v,0),L-5,yy+4)}
 x.textAlign='center';for(let m=Math.ceil(t0/360)*360;m<=st.t;m+=360)x.fillText(hhmm(m),Math.min(Math.max(X(m),L+14),L+Wd-14),h-5);x.globalAlpha=1;
 for(const v of lims){x.strokeStyle='#e5484d';x.setLineDash([5,4]);x.lineWidth=1.5;x.beginPath();x.moveTo(L,Y(v));x.lineTo(L+Wd,Y(v));x.stroke()}x.setLineDash([]);x.lineWidth=2.2;
 for(const [get,col] of series){x.strokeStyle=col;x.beginPath();let pen=false;for(const p of st.hist){const v=get(p);if(v==null){pen=false;continue}const yy=Y(Math.min(hi,Math.max(lo,v)));if(pen)x.lineTo(X(p.t),yy);else{x.moveTo(X(p.t),yy);pen=true}}x.stroke()}
}
function charts(){
 chart($('#stc-u'),[[p=>p.u.A1,'#8b5cf6'],[p=>p.u.B1A,'#e5484d'],[p=>p.u.B1B,'#f2994a'],[p=>p.u.B2,'#64748b'],[p=>p.u.C,'#2f80ed']],85,115,[90,110]);
 let mx=100;for(const p of st.hist)for(const k in p.l)mx=Math.max(mx,p.l[k]||0);
 chart($('#stc-l'),[[p=>p.l.AT1,'#8b5cf6'],[p=>p.l.AT2,'#14b8a6'],[p=>p.l.T1,'#2f80ed']],0,Math.ceil(mx*1.1/20)*20,[100]);
}

/* ---- pornire ---- */
build();
st.t=0;step(0);st.logs=[];log('The substation is in its normal configuration. Day 1, 00:00.','');
tapShow();exRender();renderFaults();
let fitted=false;
function shown(){if(!fitted){fit(true);fitted=true}upd();charts()}
window.addEventListener('hashchange',()=>{if(location.hash==='#statie')setTimeout(shown,0)});
if(location.hash==='#statie')setTimeout(shown,0);
const ro=new ResizeObserver(()=>{if(!$('#v-st').hidden)charts()});$$('#v-st canvas').forEach(c=>ro.observe(c));
setInterval(()=>{if($('#v-st').hidden||!st.run)return;step(st.speed*0.1);upd();charts()},100);
window.__st={st,DEV,CELLS,B,TR,solve,exec,check,D,FAULTS,applyFault,step,EX,normal,clearFault};
})();
