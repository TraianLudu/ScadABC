(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const f=(x,d=1)=>Number(x||0).toLocaleString('ro-RO',{minimumFractionDigits:d,maximumFractionDigits:d});
const pad=n=>String(n).padStart(2,'0');
const hhmm=m=>{m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(Math.floor(m%60))};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LVC=u=>u>=100?'hv':u>=10?'mv':'lv';
const fmtN=v=>v>=1?f(v,0)+' kV':f(v*1000,0)+' V';
const fmtU=u=>u>=1?f(u,u>=100?1:2)+' kV':f(u*1000,0)+' V';
const COL=['#f2994a','#9b51e0','#2f80ed','#e5484d','#14b8a6','#c98a00','#ec4899','#64748b'];
const g=(h,m,s)=>{let d=Math.abs(h-m);d=Math.min(d,24-d);return Math.exp(-(d*d)/(2*s*s))};
const fRes=h=>0.28+0.3*g(h,7.5,1.2)+0.72*g(h,20.3,2)+0.12*g(h,13,2.5);
const fCom=h=>0.35+0.65*g(h,12.5,3.5);
const fInd=h=>0.8+0.12*Math.sin(h/24*6*Math.PI);
const sun=h=>h>7&&h<18?Math.sin(Math.PI*(h-7)/11)**1.3:0;

/* ---------- model ---------- */
const TYPES={
 src:{n:'Sursă 110 kV',pre:'Sistem ',c:'hv',def:()=>({un:110,k:100})},
 bus:{n:'Bară',pre:'Bara ',c:'mv',def:()=>({un:20,w:200})},
 tr:{n:'Transformator',pre:'T',c:'mv',def:()=>({kind:'20/0.4',sn:630,uk:4.5,tap:0})},
 case:{n:'Cartier de case',pre:'Cartier ',c:'lv',def:()=>({nr:40,kw:2.2,pv:0,kwp:4,cos:0.93})},
 bloc:{n:'Bloc',pre:'Bloc ',c:'lv',def:()=>({et:10,ap:4,kw:1.6,pv:1,kwp:120,cos:0.93})},
 pv:{n:'Parc fotovoltaic',pre:'Parc PV ',c:'pv',def:()=>({un:0.4,kwp:300})},
 ind:{n:'Consumator generic',pre:'Consumator ',c:'mv',def:()=>({un:20,pk:2000,prof:'com',cos:0.9})},
 school:{n:'Școală',pre:'Școala ',c:'lv',def:()=>({un:0.4,pk:80,cos:0.95})},
 univ:{n:'Campus universitar',pre:'Campus ',c:'mv',def:()=>({un:20,pk:1500,cos:0.93})},
 office:{n:'Clădire de birouri',pre:'Birouri ',c:'mv',def:()=>({un:20,pk:1200,cos:0.93})},
 shop:{n:'Magazin',pre:'Magazin ',c:'lv',def:()=>({un:0.4,pk:40,cos:0.92})},
 mall:{n:'Mall',pre:'Mall ',c:'mv',def:()=>({un:20,pk:3000,cos:0.92})},
 factory:{n:'Fabrică',pre:'Fabrica ',c:'mv',def:()=>({un:20,pk:5000,cos:0.88})},
 hosp:{n:'Spital',pre:'Spital ',c:'mv',def:()=>({un:20,pk:1500,cos:0.92})},
 police:{n:'Poliție',pre:'Poliția ',c:'lv',def:()=>({un:0.4,pk:120,cos:0.93})},
 fire:{n:'Pompieri',pre:'Pompieri ',c:'lv',def:()=>({un:0.4,pk:80,cos:0.93})},
 admin:{n:'Clădire administrativă',pre:'Administrativ ',c:'lv',def:()=>({un:0.4,pk:300,cos:0.93})},
 dc:{n:'Centru de date AI',pre:'Centru de date ',c:'hv',def:()=>({un:110,pk:30000,cos:0.98})},
 bess:{n:'Stocare în baterii (BESS)',pre:'BESS ',c:'pv',def:()=>({un:20,pn:2000,cap:4000,mode:'auto'})},
 wind:{n:'Parc eolian',pre:'Parc eolian ',c:'pv',def:()=>({un:20,pn:15000})},
 chp:{n:'Termocentrală cu cogenerare',pre:'CET ',c:'hv',def:()=>({un:110,pn:50000,sp:80,uset:100})},
 nuc:{n:'Centrală nucleară',pre:'CNE ',c:'hv',def:()=>({un:110,pn:77000,sp:100,uset:100})},
 hydro:{n:'Hidrocentrală',pre:'CHE ',c:'mv',def:()=>({un:110,pn:50000,sp:70,peak:1,uset:100})},
};
const CAT_NET=['src','bus','tr'],CAT_GEN=['pv','wind','chp','nuc','hydro','bess'],CAT_CONS=['case','bloc','school','univ','office','shop','mall','factory','dc','hosp','police','fire','admin','ind'];
/* tensiuni permise (prima = implicită) și profile de consum */
const UNS={bess:[20,0.4,110],hosp:[20,0.4],police:[0.4,20],fire:[0.4],admin:[0.4,20],pv:[0.4,20,110],ind:[20,0.4],school:[0.4,20],univ:[20,0.4],office:[20,0.4],shop:[0.4],mall:[20,0.4],factory:[20,0.4,110],dc:[110,20],wind:[20,110],chp:[110,20],nuc:[110],hydro:[110,20]};
const PRANGE=v=>v>=100?[5000,500000,1000]:v>=10?[200,20000,100]:[10,1000,5];
const DEFP=v=>v>=100?50000:v>=10?3000:100;
function setUn(n,v){
 n.p.un=v;const key=n.type==='pv'?'kwp':isGen(n)?'pn':(PROF[n.type]||n.type==='ind')?'pk':null;if(!key)return;
 const [mn,mx]=n.type==='nuc'?[50000,1400000]:PRANGE(v);if(!(n.p[key]>=mn&&n.p[key]<=mx))n.p[key]=n.type==='nuc'?77000:Math.min(v>=10&&v<100?10000:mx,Math.max(mn,n.p[key]));
}
const PROF={hosp:h=>0.62+0.38*g(h,12,4.5),police:h=>0.55+0.3*g(h,13,5)+0.15*g(h,21,2),fire:h=>0.5+0.35*g(h,13,4.5)+0.15*g(h,20,2),admin:h=>0.12+0.88*g(h,11.5,2.6),school:h=>0.15+0.85*g(h,11,2.8),univ:h=>0.25+0.75*g(h,13,3.8),office:h=>0.2+0.8*g(h,13,3),shop:h=>0.15+0.85*g(h,14,3.8),mall:h=>0.2+0.8*g(h,17,4.2),factory:h=>fInd(h),dc:h=>0.88+0.08*g(h,15,4)};
const volts=n=>n.type==='tr'?n.p.kind.split('/').map(Number):(n.type==='case'||n.type==='bloc')?[0.4]:[n.p.un];
const common=(a,b)=>{const vb=volts(b);return volts(a).find(v=>vb.includes(v))};
const hasPV=n=>n.type==='pv'||((n.type==='case'||n.type==='bloc')&&n.p.pv);
const isGen=n=>CAT_GEN.includes(n.type);
const hasProd=n=>hasPV(n)||isGen(n);
const isLoad=n=>CAT_CONS.includes(n.type);
const isCons=n=>isLoad(n)||isGen(n);
const fmtP=kw=>Math.abs(kw)>=1000?f(kw/1000,Math.abs(kw)>=10000?1:2)+' MW':f(kw,0)+' kW';
/* catalog: [secțiune, I admisibil A, r Ω/km, x Ω/km, b µS/km], valori tipice aproximative, conductoare de aluminiu */
const CAT={
 '110LEA':[['150 mm² Ol-Al',450,0.2,0.41,2.7],['185 mm² Ol-Al',535,0.16,0.4,2.75],['240 mm² Ol-Al',645,0.12,0.39,2.8],['300 mm² Ol-Al',740,0.1,0.38,2.85],['2×240 mm² Ol-Al',1290,0.06,0.3,3.4]],
 '110cab':[['240 mm² Al',500,0.125,0.15,47],['400 mm² Al',650,0.078,0.14,53],['630 mm² Al',820,0.047,0.13,66],['1000 mm² Al',1000,0.03,0.12,79],['2×1000 mm² Al',2000,0.015,0.06,158]],
 '20LEA':[['35 mm² Ol-Al',170,0.85,0.4,2.7],['50 mm² Ol-Al',210,0.6,0.39,2.75],['70 mm² Ol-Al',265,0.42,0.38,2.8],['95 mm² Ol-Al',320,0.31,0.37,2.85],['120 mm² Ol-Al',375,0.24,0.36,2.9],['185 mm² Ol-Al',500,0.16,0.35,3.0]],
 '20cab':[['70 mm² Al',210,0.44,0.13,63],['95 mm² Al',250,0.32,0.12,69],['150 mm² Al',320,0.21,0.11,82],['185 mm² Al',360,0.16,0.11,88],['240 mm² Al',415,0.125,0.105,97],['300 mm² Al',465,0.1,0.1,107],['2×300 mm² Al',930,0.05,0.05,214],['3×300 mm² Al',1395,0.033,0.034,321]],
 '04LEA':[['16 mm² Al torsadat',75,1.91,0.1,0],['25 mm² Al torsadat',100,1.2,0.1,0],['35 mm² Al torsadat',125,0.87,0.1,0],['50 mm² Al torsadat',155,0.64,0.1,0],['70 mm² Al torsadat',195,0.44,0.1,0],['95 mm² Al torsadat',240,0.32,0.1,0]],
 '04cab':[['25 mm² Al',100,1.2,0.09,0],['50 mm² Al',145,0.64,0.085,0],['70 mm² Al',180,0.44,0.08,0],['95 mm² Al',215,0.32,0.08,0],['150 mm² Al',275,0.21,0.08,0],['240 mm² Al',365,0.13,0.08,0],['2×240 mm² Al',730,0.065,0.04,0],['3×240 mm² Al',1095,0.043,0.027,0],['4×240 mm² Al',1460,0.033,0.02,0],['5×240 mm² Al',1825,0.026,0.016,0],['7×240 mm² Al',2555,0.019,0.011,0]],
};
const CDEF={'110LEA':2,'110cab':2,'20LEA':2,'20cab':2,'04LEA':4,'04cab':4};
const ckey=(v,k)=>(v>=100?'110':v>=10?'20':'04')+(k==='LEA'?'LEA':'cab');
const crange=(v,k)=>{const c=CAT[ckey(v,k)];return [c[0][1],c[c.length-1][1]]};
function fromI(v,k,I){
 const c=CAT[ckey(v,k)];I=Math.min(c[c.length-1][1],Math.max(c[0][1],I));
 let i=0;while(i<c.length-2&&I>c[i+1][1])i++;
 const [,I0,r0,x0,b0]=c[i],[,I1,r1,x1,b1]=c[i+1],t=Math.log(I/I0)/Math.log(I1/I0);
 const near=c.reduce((b,e)=>Math.abs(Math.log(e[1]/I))<Math.abs(Math.log(b[1]/I))?e:b);
 return {imax:Math.round(I),r:Math.exp(Math.log(r0)+t*(Math.log(r1)-Math.log(r0))),x:x0+t*(x1-x0),b:Math.max(0,b0+t*(b1-b0)),sec:near[0]};
}
const bOf=e=>{const a=N(e.a),b=N(e.b);if(!a||!b)return 0;const v=common(a,b);return v==null?0:fromI(v,e.p.kind,e.p.imax).b};
function trLoss(n,force){const p=n.p;if(force||p.dpk==null||p.la){const hv=p.kind==='110/20';Object.assign(p,{dpk:+(0.01*p.sn).toFixed(1),dp0:+(0.0015*p.sn).toFixed(2),i0:hv?0.6:1.5,la:1})}}
const QLIM=n=>{const q=n.p.pn*Math.tan(Math.acos(0.85));return [-0.3*q,q]};
const EDEF=(v,k)=>{const c=CAT[ckey(v,k)][CDEF[ckey(v,k)]],o=fromI(v,k,c[1]);return {imax:o.imax,r:o.r,x:o.x}};
function sizeLinks(t){
 if(!t||t.type!=='tr')return;
 for(const e of net.edges){if(!(e.a===t.id||e.b===t.id)||!e.p.auto)continue;
  const a=N(e.a),b=N(e.b);if(!a||!b)continue;const v=common(a,b),In=t.p.sn/(Math.sqrt(3)*v);
  const [mn]=crange(v,e.p.kind),o=fromI(v,e.p.kind,Math.max(mn,In*1.05));Object.assign(e.p,{imax:o.imax,r:o.r,x:o.x})}
}

let net=null;
const KEY='scadabc-net';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(net))}catch(e){}};
const N=id=>net.nodes.find(n=>n.id===id),E=id=>net.edges.find(e=>e.id===id);
const nid=()=>'x'+(++net.uid);
function freeName(pre,list){
 const re=new RegExp('^'+pre.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(\\d+)(?!\\d)'),used=new Set();
 for(const o of list){const m=re.exec(o.name);if(m)used.add(+m[1])}
 let k=1;while(used.has(k))k++;return pre+k;
}
function mkNode(type,x,y,p,name){
 const n={id:nid(),type,x,y,name:name||freeName(TYPES[type].pre,net.nodes),p:{...TYPES[type].def(),...(p||{})}};
 if(type==='tr')trLoss(n);
 net.nodes.push(n);return n;
}
let newKind='auto';
function mkEdge(a,b,p){
 const v=common(a,b),sub=a.type==='tr'||b.type==='tr'||(a.type==='bus'&&b.type==='bus');
 const kind=newKind!=='auto'&&!sub?newKind:(sub||v<1?'cab':'LEA');
 const e={id:nid(),a:a.id,b:b.id,cb:1,name:freeName('L',net.edges),p:{kind,len:sub?(v<1?0.02:0.1):(v>=100?20:v>=10?8:0.3),...EDEF(v,kind),...(p||{})}};
 if(sub&&(a.type==='tr'||b.type==='tr')&&!(p&&p.imax)){e.p.auto=1;sizeLinks(a.type==='tr'?a:b)}
 net.edges.push(e);sizeLinks(a.type==='tr'?a:b.type==='tr'?b:null);return e;
}
function example(){
 net={nodes:[],edges:[],seq:{},uid:0};
 const s=mkNode('src',300,40,{},'Sistem 110 kV');
 const t1=mkNode('tr',300,125,{kind:'110/20',sn:25000,uk:10,tap:2},'T1 stație');
 const b20=mkNode('bus',300,200,{un:20,w:300},'Bara 20 kV stație');
 const t2=mkNode('tr',220,350,{kind:'20/0.4',sn:630,uk:4.5,tap:1},'T2 PT');
 const b04=mkNode('bus',220,430,{un:0.4,w:280},'Bara 0,4 kV PT');
 const bl=mkNode('bloc',130,540,{et:10,ap:4,kw:1.6,pv:1,kwp:120},'Bloc A');
 const cs=mkNode('case',320,540,{nr:40,kw:2.2},'Cartier 1');
 const ind=mkNode('ind',460,350,{un:20,pk:2500,prof:'com'},'Zona comercială');
 mkEdge(s,t1);mkEdge(t1,b20);
 mkEdge(b20,t2,{kind:'LEA',len:12,...EDEF(20,'LEA')});
 mkEdge(b20,ind,{kind:'LEA',len:6,...EDEF(20,'LEA')});
 mkEdge(t2,b04);mkEdge(b04,bl,{len:0.3});mkEdge(b04,cs,{kind:'LEA',len:0.3,...EDEF(0.4,'LEA')});
 net.seq={src:1,tr:2,bus:2,bloc:1,case:1,ind:1,L:7};
 return net;
}
/* aceeași rețea în RO și EN: numele puse automat se traduc la încărcare */
const NM=[['Sistem 110 kV','Grid 110 kV'],['T1 stație','T1 substation'],['Bara 20 kV stație','Bus 20 kV substation'],['T2 PT','T2 distribution'],['Bara 0,4 kV PT','Bus 0.4 kV'],['Bloc A','Block A'],['Zona comercială','Shopping district']];
const NPRE=[['Sistem ','Grid '],['Bara ','Bus '],['Cartier ','Estate '],['Bloc ','Block '],['Parc PV ','Solar park '],['Consumator ','Load '],['Școala ','School '],['Birouri ','Offices '],['Magazin ','Shop '],['Fabrica ','Factory '],['Centru de date ','Data centre '],['Parc eolian ','Wind farm '],['CET ','CHP '],['CNE ','NPP '],['CHE ','Hydro '],['Spital ','Hospital '],['Poliția ','Police '],['Pompieri ','Fire station '],['Administrativ ','Admin building ']];
function tn(s,to){if(s==='Cartier Viilor')s='Cartier 1';const a=to==='en'?0:1,b=1-a;for(const m of NM)if(s===m[a])return m[b];
 for(const p of NPRE)if(s.startsWith(p[a])&&/^(\d+|[A-Z])$/.test(s.slice(p[a].length)))return p[b]+s.slice(p[a].length);return s}
try{net=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){net=null}
if(net&&Array.isArray(net.nodes))for(const n of net.nodes)if(typeof n.name==='string')n.name=tn(n.name,'ro');
if(!net||!Array.isArray(net.nodes)||!Array.isArray(net.edges))example();
else{for(const e of net.edges){const a=N(e.a),b=N(e.b);if(!a||!b)continue;const v=common(a,b);if(v==null)continue;if(e.p.kind!=='LEA')e.p.kind='cab';
  if(e.p.auto===undefined&&(a.type==='tr'||b.type==='tr')&&e.p.len<=0.2)e.p.auto=1;
  const o=fromI(v,e.p.kind,e.p.imax||EDEF(v,e.p.kind).imax);Object.assign(e.p,{imax:o.imax,r:o.r,x:o.x})}
 for(const n of net.nodes){if(TYPES[n.type])n.p={...TYPES[n.type].def(),...n.p};if(n.type==='tr')trLoss(n);sizeLinks(n)}}

/* ---------- undo ---------- */
const undo=[];let lastSnap=0,lastKey='';
function snap(key){const now=Date.now();if(key&&key===lastKey&&now-lastSnap<1500){lastSnap=now;return}lastKey=key||'';lastSnap=now;undo.push(JSON.stringify(net));if(undo.length>60)undo.shift()}

/* ---------- simulation ---------- */
const st={t:0,run:false,started:false,speed:10,cloud:0.2,F:{},rep:60,hist:[],logs:[],tm:{},pvOff:{},R:null,last:{},soc:{},bp:{}};
const nz={l:1,c:.3,w:.5};

function load(n,h){
 const p=n.p,s=sun(h)*(1-st.cloud*nz.c),off=st.pvOff[n.id]>0||st.F['pv:'+n.id];
 let pl=0,pv=0;
 if(n.type==='pv'){if(!off&&!st.F['g:'+n.id])pv=p.kwp*s}
 else if(n.type==='case'){pl=p.nr*p.kw*0.8*fRes((h+0.4)%24)*nz.l;if(p.pv&&!off)pv=p.nr*p.kwp*s}
 else if(n.type==='bloc'){pl=p.et*p.ap*p.kw*0.9*fRes(h)*nz.l;if(p.pv&&!off)pv=p.kwp*s}
 else if(n.type==='ind'){pl=p.pk*(p.prof==='ind'?fInd(h):fCom(h))*nz.l}
 else if(PROF[n.type])pl=p.pk*PROF[n.type](h)*nz.l;
 else if(n.type==='bess'){const b=off||st.F['g:'+n.id]?0:(st.bp[n.id]||0);if(b>0)pv=b;else pl=-b}
 else if(isGen(n)&&!off&&!st.F['g:'+n.id]){
  if(n.type==='wind')pv=p.pn*Math.min(1,Math.max(0,(nz.w-0.12)/0.6))**2.2;
  else if(n.type==='hydro')pv=p.pn*p.sp/100*(p.peak?Math.min(1,0.35+0.65*(fRes(h)-0.28)/0.75):1);
  else pv=p.pn*p.sp/100*(n.type==='chp'?0.92+0.08*Math.cos((h-6)/24*2*Math.PI):1);
 }
 const q=pl*Math.tan(Math.acos(Math.min(1,p.cos||1)));
 return {pl,pv,P:pl-pv,Q:q};
}

function compute(){const a=sweep(null);return a.root&&a.n[a.root].on?sweep(a):a}
function sweep(prev){
 const h=(st.t/60)%24,R={n:{},e:{},pe:{},el:{},warn:[],root:null,lossL:0,lossT:0,pc:0,pg:0,imp:0};
 for(const n of net.nodes)R.n[n.id]={on:false,U:0,lvl:volts(n)[0],P:0,Q:0,pl:0,pv:0,fp:0,fq:0,ld:0};
 const srcs=net.nodes.filter(n=>n.type==='src');
 if(!srcs.length){R.warn.push('Adaugă o sursă (sistemul de 110 kV) ca să alimentezi rețeaua.');return R}
 if(srcs.length>1)R.warn.push('Deocamdată e folosită doar prima sursă; celelalte sunt ignorate.');
 const root=srcs[0];R.root=root.id;
 if(st.F['src:'+root.id])return R;
 const adj=new Map(net.nodes.map(n=>[n.id,[]]));
 for(const e of net.edges)if(e.cb&&adj.has(e.a)&&adj.has(e.b)){adj.get(e.a).push([e.b,e]);adj.get(e.b).push([e.a,e])}
 const order=[root.id],par={},seen=new Set([root.id]);
 for(let i=0;i<order.length;i++){const id=order[i];for(const [o,e] of adj.get(id)){if(e===R.pe[id])continue;if(seen.has(o)){if(R.pe[o]!==e)R.e[e.id]={loop:true};continue}seen.add(o);par[o]=id;R.pe[o]=e;order.push(o)}}
 for(const id of order){const r=R.n[id],L=load(N(id),h);r.on=true;Object.assign(r,L)}
 const Upv=(id,v)=>{const q=prev&&prev.n[id];return q&&q.on&&q.U>0.05*v?q.U:v};
 for(let i=order.length-1;i>=0;i--){
  const id=order[i],r=R.n[id],n=N(id);r.fp+=r.P;r.fq+=r.Q;R.pc+=r.pl;R.pg+=r.pv;
  if(n.type==='tr'){trLoss(n);const sn=n.p.sn,hv=volts(n)[0],uh=Upv(id,hv)/hv,k=Math.hypot(r.fp,r.fq)/sn/uh,cu=n.p.dpk*k*k,fe=n.p.dp0*uh*uh,ur=n.p.dpk/sn*100,ux=Math.sqrt(Math.max(n.p.uk*n.p.uk-ur*ur,0));r.tl=cu+fe;r.fp+=cu+fe;r.fq+=ux/100*sn*k*k+n.p.i0/100*sn*uh*uh;R.lossT+=cu+fe}
  const p=par[id];
  if(p){const e=R.pe[id],v=common(n,N(p)),Uc=n.type==='tr'?Upv(id,v):Upv(id,v),qc=Uc*Uc*bOf(e)*e.p.len/1000,I=Math.hypot(r.fp,r.fq-qc/2)/(Math.sqrt(3)*Uc),l=3*I*I*e.p.r*e.p.len/1000,lq=3*I*I*e.p.x*e.p.len/1000;R.el[e.id]=l;R.qc=R.qc||{};R.qc[e.id]=qc;R.lossL+=l;R.n[p].fp+=r.fp+l;R.n[p].fq+=r.fq+lq-qc}
 }
 const rt=R.n[root.id];R.imp=rt.fp;rt.U=root.p.un*root.p.k/100*(st.F['low:'+root.id]?0.92:1);rt.lvl=root.p.un;
 for(const id of order.slice(1)){
  const n=N(id),p=N(par[id]),e=R.pe[id],v=common(n,p),rp=R.n[p.id];
  let Us=rp.U;
  if(p.type==='tr'&&Math.abs(v-rp.lvl)>1e-6){
   const hv=volts(p)[0],stp=hv>=100?0.0125:0.025,tf=1+p.p.tap*stp,sn=p.p.sn/1000;
   const Rt=p.p.dpk/1000*v*v/(sn*sn),Zt=p.p.uk/100*v*v/sn,Xt=Math.sqrt(Math.max(Zt*Zt-Rt*Rt,0)),U0=Us*(v/rp.lvl)*(v<rp.lvl?tf:1/tf);
   Us=U0-(rp.fp*Rt+rp.fq*Xt)/(Math.max(U0,0.05*v)*1000);
  }
  Us=Math.max(Us,0.05*v);
  const r=R.n[id],Rl=e.p.r*e.p.len,Xl=e.p.x*e.p.len;
  r.U=Math.max(0,Us-(r.fp*Rl+r.fq*Xl)/(Us*1000));r.lvl=v;
  const I=Math.hypot(r.fp,r.fq)/(Math.sqrt(3)*Us);
  R.e[e.id]={on:true,I,ld:I/e.p.imax*100,loss:R.el[e.id]||0,P:r.fp,dir:e.a===p.id?1:-1,v};
 }
 for(const n of net.nodes)if(n.type==='tr'){const r=R.n[n.id];if(r.on)r.ld=Math.hypot(r.fp,r.fq)/n.p.sn*100}
 return R;
}

function log(m){st.logs.unshift([st.t,m]);if(st.logs.length>80)st.logs.pop();renderLog()}
function trip(e,m){if(e&&e.cb){e.cb=0;log(m);return true}return false}
const adjE=id=>net.edges.filter(e=>e.a===id||e.b===id).map(e=>e.id);

function FL(){
 const L=[],nm=id=>N(id)?.name||'?';
 for(const n of net.nodes){
  if(n.type==='src'){L.push({k:'src:'+n.id,n:'Căderea sursei '+n.name,d:'Toată rețeaua rămâne fără tensiune până revine sursa.',tr:[]});L.push({k:'low:'+n.id,n:'Tensiune scăzută la '+n.name,d:'Tensiunea sursei scade cu 8 %. Nu declanșează nimic, dar pot apărea alarme.',tr:[]})}
  if(n.type==='tr')L.push({k:'n:'+n.id,n:'Defect intern în '+n.name,d:'Protecția de gaze (Buchholz) declanșează întrerupătoarele transformatorului.',tr:adjE(n.id)});
  if(isLoad(n))L.push({k:'n:'+n.id,n:'Scurtcircuit în instalația '+n.name,d:'Se declanșează întrerupătorul care alimentează '+n.name+'.',tr:adjE(n.id)});
  if(n.type==='case'||n.type==='bloc'){if(n.p.pv)L.push({k:'pv:'+n.id,n:'Defect la invertorul PV de la '+n.name,d:'PV-ul nu mai produce până la reparație.',tr:[]})}
  else if(isGen(n))L.push({k:'g:'+n.id,n:'Oprire de avarie la '+n.name,d:'Centrala iese din funcțiune și nu mai produce până la reparație. Puterea lipsă vine din sistem.',tr:[]});
 }
 for(const e of net.edges)L.push({k:'e:'+e.id,n:'Scurtcircuit pe linia '+e.name+' ('+nm(e.a)+' – '+nm(e.b)+')',d:'Protecția maximală de curent declanșează întrerupătorul liniei.',tr:[e.id]});
 return L;
}
function cleanF(){const ks=new Set(FL().map(x=>x.k));for(const k in st.F)if(!ks.has(k))delete st.F[k];renderFaults()}
function faultOn(e){const x=FL().find(x=>st.F[x.k]&&x.tr.includes(e.id));if(x&&e.cb)trip(e,'Închidere pe defect: linia '+e.name+' declanșează imediat.')}
function resolve(k,auto){
 const x=FL().find(x=>x.k===k);delete st.F[k];if(!x){renderFaults();return}
 log((auto?'Echipa a reparat: ':'Defect rezolvat manual: ')+x.n+'.');
 for(const id of x.tr){const e=E(id);if(e&&!e.cb){e.cb=1;log('Linia '+e.name+' reanclanșată după reparație.')}}
 renderFaults();save();
}

function alarms(R){
 const a=[];if(!R)return a;
 for(const w of R.warn)a.push(['w',w]);
 for(const n of net.nodes){const r=R.n[n.id];if(!r)continue;
  if(isCons(n)&&!r.on)a.push(['w',n.name+' e fără tensiune']);
  if(r.on&&n.type!=='tr'){const pu=r.U/r.lvl;if(pu<0.9)a.push(['b','Tensiune scăzută la '+n.name+': '+fmtU(r.U)]);else if(pu>1.1)a.push(['b','Supratensiune la '+n.name+': '+fmtU(r.U)])}
  if(n.type==='tr'&&r.on){if(r.ld>100)a.push(['b',n.name+' supraîncărcat: '+f(r.ld,0)+' %']);else if(r.ld>90)a.push(['w',n.name+' încărcat '+f(r.ld,0)+' %'])}
  if(st.pvOff[n.id]>0)a.push(['w',(n.type==='case'||n.type==='bloc'?'PV-ul de la ':'')+n.name+' e deconectat după o supratensiune: revine în ~'+Math.ceil(st.pvOff[n.id])+' min']);
 }
 for(const e of net.edges){const r=R.e[e.id];
  if(!e.cb)a.push(['w','Întrerupătorul liniei '+e.name+' e deschis']);
  if(r&&r.loop)a.push(['w','Linia '+e.name+' închide o buclă: deocamdată e tratată ca deschisă']);
  if(r&&r.on){if(r.ld>100)a.push(['b','Linia '+e.name+' e supraîncărcată: '+f(r.I,0)+' A'+(r.ld<=130?' (declanșează în ~'+Math.max(1,Math.ceil(20-(st.tm['ol'+e.id]||0)))+' min)':'')]);else if(r.ld>90)a.push(['w','Linia '+e.name+' e aproape de limită: '+f(r.I,0)+' A'])}
 }
 return a;
}

function bessCtl(dt){
 const h=(st.t/60)%24,R0=st.R;
 for(const n of net.nodes){if(n.type!=='bess')continue;const p=n.p,cap=p.cap;if(st.soc[n.id]==null)st.soc[n.id]=cap*0.5;st.soc[n.id]=Math.min(cap,st.soc[n.id]);
  const on=R0&&R0.n[n.id]&&R0.n[n.id].on&&!st.F['g:'+n.id]&&!(st.pvOff[n.id]>0);let b=0;
  if(on){const imp0=R0.imp+(st.bp[n.id]||0);
   if(p.mode==='sch'){if(h<6)b=-p.pn;else if(h>=17&&h<22)b=p.pn}
   else if(imp0<-1)b=-Math.min(p.pn,-imp0);
   else if(h>=17&&h<23)b=Math.min(p.pn,Math.max(0,imp0));
   else if(h>=1&&h<5&&st.soc[n.id]<0.5*cap)b=-0.5*p.pn}
  const soc=st.soc[n.id],H=Math.max(dt,0.1)/60;
  if(b<0)b=-Math.min(-b,(cap-soc)/(0.95*H));else if(b>0)b=Math.min(b,Math.max(0,soc-0.05*cap)*0.95/H);
  st.soc[n.id]=Math.min(cap,Math.max(0,soc+(b<0?-b*0.95:-b/0.95)*dt/60));st.bp[n.id]=Math.abs(b)<0.5?0:b}
}
function step(dt){
 st.t+=dt;
 const sc=Math.sqrt(Math.max(dt,0.01)/5);
 nz.l=Math.min(1.12,Math.max(0.88,nz.l+(Math.random()-0.5)*0.05*sc));
 nz.c=Math.min(1,Math.max(0,nz.c+(Math.random()-0.5)*0.15*sc));
 nz.w=Math.min(1,Math.max(0,nz.w+(Math.random()-0.5)*0.12*sc));
 for(const k in st.F){st.F[k]-=dt;if(st.F[k]<=0)resolve(k,true)}
 for(const x of FL())if(st.F[x.k])for(const id of x.tr){const e=E(id);if(e&&e.cb)trip(e,'Închidere pe defect: linia '+e.name+' declanșează din nou.')}
 for(const id in st.pvOff){st.pvOff[id]-=dt;if(st.pvOff[id]<=0){delete st.pvOff[id];const n=N(id);if(n)log('PV-ul de la '+n.name+' s-a reconectat.')}}
 bessCtl(dt);
 let R=compute(),ch=false;
 for(const e of net.edges){const r=R.e[e.id],k='ol'+e.id;
  if(r&&r.on&&r.I>e.p.imax*1.3){st.tm[k]=0;ch=trip(e,'Protecția maximală de curent a declanșat linia '+e.name+' ('+f(r.I,0)+' A).')||ch;continue}
  st.tm[k]=r&&r.on&&r.I>e.p.imax?(st.tm[k]||0)+dt:0;
  if(st.tm[k]>20){st.tm[k]=0;ch=trip(e,'Suprasarcină prelungită pe linia '+e.name+' ('+f(r.I,0)+' A, peste '+e.p.imax+' A timp de 20 min): protecția a declanșat linia.')||ch}}
 for(const n of net.nodes){const r=R.n[n.id],k='tr'+n.id,o='ov'+n.id;
  if(n.type==='tr'){st.tm[k]=r.on&&r.ld>120?(st.tm[k]||0)+dt:0;if(st.tm[k]>30){st.tm[k]=0;ch=trip(R.pe[n.id],'Suprasarcină prelungită pe '+n.name+': protecția l-a deconectat.')||ch}}
  if(hasProd(n)){st.tm[o]=r.on&&r.pv>0&&r.U/r.lvl>1.1?(st.tm[o]||0)+dt:0;if(st.tm[o]>10){st.tm[o]=0;st.pvOff[n.id]=30;log((isGen(n)&&n.type!=='pv'?'Protecția de supratensiune a deconectat '+n.name:'Invertoarele PV de la '+n.name+' s-au deconectat din cauza supratensiunii')+'.');ch=true}}
 }
 if(ch){R=compute();save()}
 st.R=R;
 const now={};
 for(const [lv,m] of alarms(R)){const k=m.split(':')[0];if(lv==='b'&&!st.last[k])log('Alarmă: '+m);now[k]=lv==='b'?2:1}
 for(const k in st.last)if(!now[k]&&st.last[k]===2)log('Revenire: '+k);
 st.last=now;
 const H=st.hist;
 if(!H.length||st.t-H[H.length-1].t>=2){
  const s={t:st.t,u:{},l:{},pc:0,pv:0,pi:0};
  for(const n of net.nodes){const r=R.n[n.id];if(isCons(n))s.u[n.id]=r.on?r.U/r.lvl*100:null;if(n.type==='tr'&&r.on)s.l[n.id]=r.ld}
  for(const e of net.edges){const r=R.e[e.id];if(r&&r.on)s.l[e.id]=r.ld}
  s.pc=R.pc;s.pv=R.pg;s.pi=R.root&&R.n[R.root].on?R.imp:0;
  H.push(s);while(H.length&&H[0].t<st.t-1440)H.shift();
 }
}

/* ---------- drawing ---------- */
const ws=$('#ws'),vp=$('#vp');
const view={tx:20,ty:20,z:1};
let sel=null,connA=null,conn=false,fitted=false;
const SZ=n=>{switch(n.type){case 'src':return[76,40];case 'bus':return[n.p.w,8];case 'tr':return[28,50];case 'case':return[100,40];case 'bloc':return[54,Math.min(n.p.et,14)*9+10];case 'pv':return[50,30];case 'school':return[92,52];case 'univ':return[116,56];case 'office':return[48,88];case 'shop':return[64,42];case 'mall':return[116,48];case 'factory':return[96,60];case 'dc':return[96,50];case 'hosp':return[100,70];case 'police':return[84,54];case 'fire':return[96,58];case 'admin':return[92,72];case 'wind':return[60,92];case 'bess':return[80,52];case 'chp':return[104,76];case 'nuc':return[118,78];case 'hydro':return[118,62];default:return[74,44]}};
function anc(n,o){const [w,h]=SZ(n);if(n.type==='bus')return[Math.min(Math.max(o.x,n.x-w/2+10),n.x+w/2-10),n.y];return[n.x,o.y>n.y?n.y+h/2:n.y-h/2]}
function geo(e){
 const a=N(e.a),b=N(e.b),[ax,ay]=anc(a,b),[bx,by]=anc(b,a),atB=b.type==='bus'&&a.type!=='bus';
 let d,lx,ly,an='middle',cb;
 if(Math.abs(ay-by)<8){
  const s=Math.sign(bx-ax)||1;d=`M${ax} ${ay}H${bx}`;lx=(ax+bx)/2;ly=ay-8;
  cb=atB?[bx-s*18,by]:[ax+s*18,ay];
 }else{
  const my=(ay+by)/2;d=`M${ax} ${ay}V${my}H${bx}V${by}`;
  if(Math.abs(ax-bx)<4){lx=ax+9;ly=my+4;an='start'}else{lx=(ax+bx)/2;ly=my-6}
  cb=atB?[bx,by+Math.sign(my-by)*Math.min(18,Math.abs(my-by)/2)]:[ax,ay+Math.sign(my-ay)*Math.min(18,Math.abs(my-ay)/2)];
 }
 return {d,lx,ly,an,cb};
}
function body(n){
 const p=n.p,[w,h]=SZ(n);
 switch(n.type){
 case 'src':return `<rect class="nf" x="-38" y="-20" width="76" height="40" rx="8"/><path d="M-18 0c6-13 12-13 18 0s12 13 18 0" stroke="#fff" stroke-width="3" fill="none"/>`;
 case 'bus':return `<rect class="nf" x="${-w/2}" y="-4" width="${w}" height="8" rx="3"/>`;
 case 'tr':return `<circle class="tw t1" cx="0" cy="-11" r="13"/><circle class="tw t2" cx="0" cy="11" r="13"/>`;
 case 'case':return [-34,0,34].map(cx=>`<polygon points="${cx-15},-4 ${cx},-18 ${cx+15},-4" fill="#e5484d"/>${p.pv?`<polygon points="${cx+1},-16 ${cx+12},-6 ${cx+6},-6 ${cx-4},-13" fill="#14b8a6"/>`:''}<rect x="${cx-12}" y="-4" width="24" height="22" class="wall"/><rect class="ehw" x="${cx-4}" y="2" width="8" height="8"/>`).join('');
 case 'bloc':{const e=Math.min(p.et,14);let s=`<rect x="-27" y="${-h/2}" width="54" height="${h}" rx="2" class="wall"/>`;if(p.pv)s+=`<rect x="-23" y="${-h/2-6}" width="46" height="6" fill="#14b8a6"/>`;for(let r=0;r<e;r++)for(let c=0;c<4;c++)s+=`<rect class="ewin" x="${-22+c*12}" y="${-h/2+5+r*9}" width="8" height="5"/>`;return s}
 case 'pv':return `<polygon points="-22,14 18,14 24,-14 -16,-14" fill="#14b8a6" stroke="#0c6b62" stroke-width="1.5"/><path d="M-8 -14l-6 28M4 -14l-6 28M14 -14l-6 28M-20 0h42" stroke="#0c6b62"/>`;
 case 'school':{let w='';for(const y of [-6,8])for(const x of [-36,-24,-12,6,18,30])if(!(y===8&&x===6))w+=`<rect class="ewin" x="${x}" y="${y}" width="7" height="8"/>`;
  return `<rect x="-42" y="-12" width="84" height="38" fill="#f2c14e"/><polygon points="-46,-12 0,-26 46,-12" fill="#c0392b"/><circle cx="0" cy="-17" r="4.5" fill="#fff"/><path d="M0 -17v-3M0 -17h2.5" stroke="#333" stroke-width="1"/>${w}<rect x="-6" y="8" width="12" height="18" fill="#7b4a2a"/><rect x="-46" y="24" width="92" height="3" fill="#8c7b6b"/>`}
 case 'univ':{let c='';for(let i=0;i<8;i++)c+=`<rect x="${-46+i*12.6}" y="-8" width="6" height="28" fill="#f8f5ee"/>`;
  return `<rect x="-54" y="-10" width="108" height="32" fill="#cdbfa6"/>${c}<polygon points="-58,-9 0,-28 58,-9" fill="#e8dfcc" stroke="#a89878"/><rect x="-58" y="-11" width="116" height="4" fill="#b8a888"/><rect x="-58" y="20" width="116" height="4" fill="#a89878"/><rect x="-54" y="24" width="108" height="4" fill="#968766"/>`}
 case 'office':{let w='';for(let r=0;r<10;r++)for(let c=0;c<4;c++)w+=`<rect class="gwin" x="${-19+c*10}" y="${-38+r*8}" width="8" height="6"/>`;
  return `<line x1="6" y1="-44" x2="6" y2="-52" stroke="#64748b" stroke-width="2"/><rect x="-22" y="-42" width="44" height="86" fill="#1f5f8b"/>${w}<polygon points="-22,-42 -6,-42 -22,-14" fill="#fff" opacity=".22"/><polygon points="22,10 22,30 4,44 -12,44" fill="#fff" opacity=".12"/>`}
 case 'shop':{let a='';for(let i=0;i<8;i++)a+=`<polygon points="${-30+i*7.5},-6 ${-22.5+i*7.5},-6 ${-21.5+i*7.5},-18 ${-28+i*7.5},-18" fill="${i%2?'#fff':'#e5484d'}"/>`;
  return `<rect x="-28" y="-6" width="56" height="28" fill="#fff3e0" stroke="#d4b896"/>${a}<rect class="ewin" x="-22" y="0" width="22" height="14"/><rect x="6" y="2" width="14" height="20" fill="#7b4a2a"/>`}
 case 'mall':{let w='';for(let i=0;i<6;i++)w+=`<rect class="gwin" x="${-50+i*17}" y="-2" width="12" height="10"/>`;
  return `<rect x="-56" y="-18" width="112" height="42" rx="3" fill="#e9e4f5"/><rect x="-56" y="-18" width="112" height="12" rx="3" fill="#9b51e0"/><text x="0" y="-9" text-anchor="middle" style="font:700 9px Barlow,sans-serif;fill:#fff;letter-spacing:2px">MALL</text>${w}<rect x="-14" y="10" width="28" height="14" fill="#8ecae6" stroke="#5b8fa8"/><line x1="0" y1="10" x2="0" y2="24" stroke="#5b8fa8"/>`}
 case 'factory':return `<path d="M-46 30V-2L-30 -14V-2L-14 -14V-2L2 -14V-2L18 -14V30Z" fill="#7f8c99"/><rect x="24" y="-30" width="10" height="60" fill="#8a96a3"/><rect x="24" y="-26" width="10" height="4" fill="#e5484d"/><rect x="18" y="4" width="28" height="26" fill="#6b7785"/>${[-40,-24,-8,8].map(x=>`<rect class="ewin" x="${x}" y="8" width="10" height="7"/>`).join('')}<g class="smk">${[0,1,2].map(i=>`<circle class="pf" cx="${29+i*3}" cy="-34" r="${4+i}" fill="#b8c0c8" style="animation-delay:${i}s"/>`).join('')}</g>`;
 case 'hosp':{let w='';for(let r=0;r<4;r++)for(let c=0;c<6;c++)if(!(r>=2&&c>=2&&c<=3))w+=`<rect class="gwin" x="${-42+c*15}" y="${-26+r*12}" width="9" height="7"/>`;
  return `<rect x="-48" y="-32" width="96" height="62" fill="#f1f5f9" stroke="#94a3b8"/><rect x="-48" y="-36" width="96" height="5" fill="#cbd5e1"/>${w}<rect x="-8" y="2" width="16" height="28" fill="#7dd3fc"/><g transform="translate(0,-48)"><rect x="-13" y="-13" width="26" height="26" rx="3" fill="#fff" stroke="#e5484d" stroke-width="1.5"/><path d="M-3.5 -9h7v5.5h5.5v7h-5.5v5.5h-7v-5.5h-5.5v-7h5.5z" fill="#e5484d"/></g>`}
 case 'police':{let w='';for(let r=0;r<2;r++)for(let c=0;c<5;c++)w+=`<rect class="gwin" x="${-34+c*14}" y="${-12+r*13}" width="9" height="8"/>`;
  return `<rect x="-40" y="-20" width="80" height="48" fill="#e2e8f0" stroke="#94a3b8"/><rect x="-42" y="-26" width="84" height="7" fill="#1e3a8a"/><rect x="-6" y="12" width="12" height="16" fill="#1e3a8a"/>${w}<g transform="translate(0,-32)"><rect x="-12" y="-3" width="24" height="6" rx="2" fill="#334155"/><rect class="led" x="-11" y="-2" width="10" height="4" rx="1.5" fill="#2f80ed"/><rect class="led" x="1" y="-2" width="10" height="4" rx="1.5" fill="#e5484d" style="animation-delay:.6s"/></g>`}
 case 'fire':return `<rect x="-46" y="-14" width="66" height="42" fill="#c0392b"/><rect x="-46" y="-18" width="66" height="5" fill="#922b21"/>${[-40,-18].map(x=>`<rect x="${x}" y="2" width="18" height="26" fill="#f1f5f9" stroke="#922b21"/><path d="M${x} 8h18M${x} 14h18M${x} 20h18" stroke="#cbd5e1"/>`).join('')}<rect x="24" y="-38" width="18" height="66" fill="#a93226"/><rect class="gwin" x="29" y="-32" width="8" height="8"/><rect class="gwin" x="29" y="-18" width="8" height="8"/><path d="M22 -38h22l-11 -10z" fill="#7b241c"/><rect class="gwin" x="-38" y="-9" width="10" height="7"/><rect class="gwin" x="-16" y="-9" width="10" height="7"/><rect class="gwin" x="6" y="-9" width="10" height="7"/>`;
 case 'admin':{let w='';for(let r=0;r<4;r++)for(let c=0;c<6;c++)w+=`<rect class="gwin" x="${-37+c*13}" y="${-22+r*11}" width="8" height="7"/>`;
  return `<rect x="-44" y="-28" width="88" height="62" fill="#d6d3d1" stroke="#a8a29e"/><polygon points="-48,-28 0,-40 48,-28" fill="#a8a29e"/>${w}<rect x="-8" y="22" width="16" height="12" fill="#78716c"/><path d="M0 -40v-16" stroke="#64748b" stroke-width="1.6"/><path d="M0 -56h12v4h-12z" fill="#2f80ed"/><path d="M0 -52h12v4h-12z" fill="#f5b301"/><path d="M0 -48h12v4h-12z" fill="#e5484d"/>`}
 case 'dc':{let r='';for(let i=0;i<9;i++)r+=`<rect x="${-40+i*9}" y="-6" width="6" height="26" fill="#1a202c"/><circle class="led" cx="${-37+i*9}" cy="${-2+(i%3)*7}" r="1.3" fill="${i%2?'#14b8a6':'#2f80ed'}" style="animation-delay:${(i*0.37)%1.2}s"/>`;
  return `<rect x="-48" y="-14" width="96" height="40" rx="3" fill="#2d3748"/>${r}${[-30,0,30].map(x=>`<circle cx="${x}" cy="-19" r="6" fill="#4a5568"/><path d="M${x-4} -19h8M${x} -23v8" stroke="#a0aec0"/>`).join('')}<rect x="-48" y="22" width="96" height="4" fill="#14b8a6"/>`}
 case 'bess':return `<rect x="-38" y="-20" width="76" height="34" rx="3" fill="#e2e8f0" stroke="#64748b"/>${[-30,-14,2,18].map(x=>`<rect x="${x}" y="-14" width="12" height="22" fill="#cbd5e1" stroke="#94a3b8"/>`).join('')}<rect x="-32" y="18" width="64" height="6" rx="2" fill="var(--pan)" stroke="#64748b"/><rect class="socb" x="-32" y="18" width="32" height="6" rx="2" fill="#14b8a6"/><path d="M-5 -26h10M0 -31v10" stroke="#0f8a7e" stroke-width="2.2"/><path d="M-5 -26h10" stroke="#0f8a7e" stroke-width="2.2" transform="translate(0,0)"/>`;
 case 'wind':return `<polygon points="-3.5,46 3.5,46 1.6,-22 -1.6,-22" fill="light-dark(#e5e7eb,#cbd5e1)" stroke="#94a3b8"/><g transform="translate(0,-24)"><g class="blades">${[0,120,240].map(a=>`<path transform="rotate(${a})" d="M0 0C3 -8 3 -20 0 -34C-2 -20 -2 -8 0 0Z" fill="#f8fafc" stroke="#94a3b8"/>`).join('')}${window.matchMedia&&'<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="4s" repeatCount="indefinite"/>'}</g><circle r="3.2" fill="#94a3b8"/></g><rect x="-20" y="44" width="40" height="3" rx="1.5" fill="#86a37a"/>`;
 case 'chp':return `<rect x="-50" y="-4" width="62" height="34" fill="#a0aec0"/><rect x="-50" y="-8" width="62" height="5" fill="#718096"/>${[-44,-30,-16,-2].map(x=>`<rect class="ewin" x="${x}" y="4" width="8" height="10"/>`).join('')}<rect x="20" y="-34" width="12" height="64" fill="#e2e8f0" stroke="#a0aec0"/>${[-30,-18,-6].map(y=>`<rect x="20" y="${y}" width="12" height="5" fill="#e5484d"/>`).join('')}<path d="M12 22H48V30" stroke="#c98a00" stroke-width="3" fill="none"/><g class="smk">${[0,1,2].map(i=>`<circle class="pf" cx="${26+i*4}" cy="-38" r="${5+i}" fill="#cbd5e0" style="animation-delay:${i}s"/>`).join('')}</g>`;
 case 'nuc':{const tw=x=>`<path d="M${x-15} 38C${x-8} 12 ${x-8} 0 ${x-11} -24L${x+11} -24C${x+8} 0 ${x+8} 12 ${x+15} 38Z" fill="#dfe5ea" stroke="#9aa5ae"/>`;
  return `${tw(-38)}${tw(-6)}<path d="M22 38V12A14 14 0 0 1 50 12V38Z" fill="#eef2f6" stroke="#9aa5ae"/><rect x="22" y="22" width="28" height="4" fill="#e5484d"/><g class="smk">${[-38,-6].map(x=>[0,1,2].map(i=>`<circle class="pf" cx="${x-4+i*4}" cy="-28" r="${7+i*2}" fill="#fff" stroke="#e2e8f0" style="animation-delay:${i*0.9}s"/>`).join('')).join('')}</g>`}
 case 'hydro':return `<polygon points="-58,-16 -8,-16 -8,30 -58,30" fill="#4fa3d8"/><path d="M-58 -12q6 -3 12 0t12 0t12 0t12 0" stroke="#bfe3f5" fill="none"/><polygon points="-10,-24 4,-24 18,30 -10,30" fill="#a8a29e" stroke="#78716c"/><path d="M6 -14l9 38M1 -14l9 40" stroke="#e7f5fc" stroke-width="2" class="spill"/><rect x="20" y="10" width="26" height="14" fill="#cbd5e1" stroke="#94a3b8"/><polygon points="16,24 58,24 58,30 16,30" fill="#4fa3d8"/>`;
 default:return `<path class="nf" d="M-37 22V-4L-23 -16V-4L-9 -16V-4L5 -16V-4L19 -16V-22H28V22Z"/>`;
 }
}
function nodeHTML(n){
 const [w,h]=SZ(n),on=sel&&sel.k==='n'&&sel.id===n.id,ca=connA===n.id;
 let lab;
 if(n.type==='bus')lab=`<text class="nlab" x="${-w/2}" y="-11">${esc(n.name)}</text><text class="nval" id="nv-${n.id}" x="${w/2}" y="-11" text-anchor="end"></text>`;
 else if(n.type==='tr'||n.type==='src')lab=`<text class="nlab" x="${n.type==='src'?46:20}" y="-4">${esc(n.name)}</text><text class="nval" id="nv-${n.id}" x="${n.type==='src'?46:20}" y="12"></text>`;
 else lab=`<text class="nlab" x="0" y="${h/2+15}" text-anchor="middle">${esc(n.name)}</text><text class="nval" id="nv-${n.id}" x="0" y="${h/2+30}" text-anchor="middle"></text>`;
 return `<g class="nd${ca?' conA':''}" id="n-${n.id}" data-n="${n.id}" transform="translate(${n.x},${n.y})"><rect x="${-w/2-10}" y="${-h/2-10}" width="${w+20}" height="${h+20}" fill="transparent"/>${body(n)}${on||ca?`<rect class="selr" x="${-w/2-7}" y="${-h/2-7}" width="${w+14}" height="${h+14}" rx="6"/>`:''}${lab}</g>`;
}
function draw(){
 const es=net.edges.filter(e=>N(e.a)&&N(e.b)),G=es.map(e=>[e,geo(e)]);
 vp.innerHTML=G.map(([e,g])=>`<g data-e="${e.id}"><path class="ehit" d="${g.d}"/><path class="ew${e.p.kind==='cab'?' cabl':''}${sel&&sel.k==='e'&&sel.id===e.id?' es':''}" id="ew-${e.id}" d="${g.d}"/>${e.p.kind==='cab'?`<path class="ein" d="${g.d}"/>`:''}<path class="fl off" id="ef-${e.id}" d="${g.d}"/><text class="elab" id="ev-${e.id}" x="${g.lx}" y="${g.ly}" text-anchor="${g.an}">${esc(e.name)}</text></g>`).join('')
  +net.nodes.map(nodeHTML).join('')
  +G.map(([e,g])=>`<g class="cb${e.cb?'':' open'}" id="cb-${e.id}" data-cb="${e.id}" transform="translate(${g.cb[0]},${g.cb[1]})"><rect x="-15" y="-15" width="30" height="30" fill="transparent"/><rect class="k" x="-7" y="-7" width="14" height="14" rx="2"/><line x1="-7" y1="7" x2="7" y2="-7"/></g>`).join('');
 upd();
}
function applyView(){vp.setAttribute('transform',`translate(${view.tx} ${view.ty}) scale(${view.z})`);$('#gridp').setAttribute('patternTransform',`translate(${view.tx} ${view.ty}) scale(${view.z})`)}
function fit(){
 const r=ws.getBoundingClientRect();if(!r.width||!net.nodes.length){applyView();return}
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(const n of net.nodes){const [w,h]=SZ(n);x0=Math.min(x0,n.x-w/2);x1=Math.max(x1,n.x+w/2);y0=Math.min(y0,n.y-h/2-14);y1=Math.max(y1,n.y+h/2+34)}
 const z=Math.min(1.6,Math.max(0.3,Math.min((r.width-30)/(x1-x0),(r.height-30)/(y1-y0))));
 view.z=z;view.tx=r.width/2-(x0+x1)/2*z;view.ty=r.height/2-(y0+y1)/2*z;applyView();
}
const lvlCol=v=>`var(--${LVC(v)})`;
function upd(){
 const R=st.R||(st.R=compute());
 for(const e of net.edges){
  const r=R.e[e.id],a=N(e.a),b=N(e.b);if(!a||!b)continue;
  const v=common(a,b),on=!!(r&&r.on),col=on?lvlCol(v):'var(--dead)';
  const ew=$('#ew-'+e.id);if(!ew)continue;
  ew.style.setProperty('--c',col);
  const cb=$('#cb-'+e.id);cb.style.setProperty('--c',on||R.n[e.a]?.on||R.n[e.b]?.on?lvlCol(v):'var(--dead)');cb.classList.toggle('open',!e.cb);
  const fl=$('#ef-'+e.id);fl.classList.toggle('off',!on||Math.abs(r.P)<0.5);if(on)fl.classList.toggle('rev',r.dir*r.P<0);
  const t=$('#ev-'+e.id);t.textContent=e.name+(on?' · '+f(r.I,0)+' A':'');t.classList.toggle('bad',on&&r.ld>100);
 }
 const h=(st.t/60)%24,night=!(h>8&&h<16.5),lv=fRes(h);
 for(const n of net.nodes){
  const r=R.n[n.id],el=$('#n-'+n.id);if(!el||!r)continue;
  const vs=volts(n);el.style.setProperty('--c',r.on?lvlCol(vs[0]):'var(--dead)');
  if(n.type==='tr'){el.style.setProperty('--c1',r.on?lvlCol(vs[0]):'var(--dead)');el.style.setProperty('--c2',r.on?lvlCol(vs[1]):'var(--dead)')}
  const t=$('#nv-'+n.id),pu=r.on?r.U/r.lvl:1;let s='';
  if(!r.on)s=n.type==='bus'||n.type==='tr'||n.type==='src'?'0':'fără tensiune';
  else if(n.type==='tr')s=f(r.ld,0)+' %';
  else if(n.type==='bus'||n.type==='src')s=fmtU(r.U);
  else if(n.type==='bess'){const q=n.p.cap?(st.soc[n.id]??n.p.cap/2)/n.p.cap*100:0;s=fmtU(r.U)+' · '+(r.pv>0.5?'↑ '+fmtP(r.pv):r.pl>0.5?'↓ '+fmtP(r.pl):'0 kW')+' · '+f(q,0)+' %'}
  else if(isGen(n))s=fmtU(r.U)+' · ↑ '+fmtP(r.pv);
  else s=fmtU(r.U)+' · '+(r.P<0?'−':'')+fmtP(Math.abs(r.P));
  t.textContent=s;t.setAttribute('class','nval'+(r.on&&(pu<0.9||pu>1.1||(n.type==='tr'&&r.ld>100))?' bad':''));
  el.querySelectorAll('.gwin').forEach((w,i)=>w.style.fill=r.on&&((night&&((i*41)%100)/100<lv*0.7)||(!night&&n.type==='office'&&((i*29)%100)<15))?'#ffd23f':'');
  if(n.type==='bess'){const b=el.querySelector('.socb');if(b)b.setAttribute('width',(64*Math.min(1,(st.soc[n.id]??n.p.cap/2)/(n.p.cap||1))).toFixed(1))}
  if(isGen(n)){el.classList.toggle('idle',!(r.on&&r.pv>1));if(n.type==='wind'){const a=el.querySelector('animateTransform'),k=r.on&&n.p.pn?r.pv/n.p.pn:0,d=k>0.02?String(Math.round(Math.max(0.8,4-3*k)*10)/10)+'s':'indefinite';if(a&&a.getAttribute('dur')!==d)a.setAttribute('dur',d)}}
  if(n.type==='bloc'||n.type==='school'||n.type==='shop'||n.type==='factory'||n.type==='chp')el.querySelectorAll('.ewin').forEach((w,i)=>w.style.fill=r.on&&night&&((i*37)%100)/100<lv*0.85?'#ffd23f':'');
  if(n.type==='case')el.querySelectorAll('.ehw').forEach((w,i)=>w.style.fill=r.on&&night&&((i*53+11)%100)/100<lv?'#ffd23f':'');
 }
 bal(R);
 $('#etime').textContent='Ziua '+(Math.floor(st.t/1440)+1)+' · '+hhmm(st.t);
 $('#ealist').innerHTML=(A=>A.length?A.map(([l,m])=>`<li class="${l==='b'?'':'w'}">${esc(m)}</li>`).join(''):'<li class="ok">Totul în parametri normali.</li>')(alarms(R));
 $$('#eflist [data-fr]').forEach(e=>e.textContent=Math.max(1,Math.ceil(st.F[e.dataset.fr]||0)));
 live();
}

function bal(R){
 const el=$('#bal');if(!el)return;
 const imp=R.imp,pg=R.pg,pc=R.pc,lo=R.lossL+R.lossT,net2=pg-pc-lo;
 el.querySelector('.bh').textContent='Bilanț: '+(net2>=0?'+':'−')+fmtP(Math.abs(net2));el.querySelector('.bb').innerHTML=`<span>${imp>=0?'Din sistem':'Trimis în sistem'}</span><b>${fmtP(Math.abs(imp))}</b><span>Producători locali</span><b>${fmtP(pg)}</b><span>Consum necesar</span><b>${fmtP(pc)}</b><span>Pierderi</span><b>${fmtP(lo)}</b><small>linii ${fmtP(R.lossL)} · trafo ${fmtP(R.lossT)}</small><span class="tot">${net2>=0?'Surplus local':'Deficit local'}</span><b class="tot ${net2>=0?'pos':'neg'}">${net2>=0?'+':'−'}${fmtP(Math.abs(net2))}</b><small>${!R.root||!R.n[R.root].on?'Rețeaua nu e alimentată din sistem.':net2>=0?'Producția acoperă consumul și pierderile; restul pleacă în sistem.':'Producătorii nu ajung; diferența vine din sistem.'}</small>`;
}
/* ---------- charts ---------- */
function chart(c,series,lo,hi,lims){
 const w=c.clientWidth,h=c.clientHeight,dpr=window.devicePixelRatio||1;if(!w)return;
 c.width=w*dpr;c.height=h*dpr;const x=c.getContext('2d');x.scale(dpr,dpr);
 const ink=getComputedStyle(c).color,L=40,W=w-46,T=8,H=h-30,t0=st.t-1440;
 const X=v=>L+(v-t0)/1440*W,Y=v=>T+H-(v-lo)/(hi-lo)*H;
 x.font='12px Barlow,sans-serif';x.fillStyle=ink;x.strokeStyle=ink;
 for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,yy=Y(v);x.globalAlpha=.12;x.beginPath();x.moveTo(L,yy);x.lineTo(L+W,yy);x.stroke();x.globalAlpha=.7;x.textAlign='right';x.fillText(f(v,0),L-5,yy+4)}
 x.textAlign='center';
 for(let m=Math.ceil(t0/360)*360;m<=st.t;m+=360)x.fillText(hhmm(m),Math.min(Math.max(X(m),L+14),L+W-14),h-5);
 x.globalAlpha=1;
 for(const v of lims){x.strokeStyle='#e5484d';x.setLineDash([5,4]);x.lineWidth=1.5;x.beginPath();x.moveTo(L,Y(v));x.lineTo(L+W,Y(v));x.stroke()}
 x.setLineDash([]);x.lineWidth=2.2;
 for(const [get,col] of series){x.strokeStyle=col;x.beginPath();let pen=false;
  for(const p of st.hist){const v=get(p);if(v==null){pen=false;continue}const yy=Y(Math.min(hi,Math.max(lo,v)));if(pen)x.lineTo(X(p.t),yy);else{x.moveTo(X(p.t),yy);pen=true}}
  x.stroke()}
}
const nice=v=>{const p=10**Math.floor(Math.log10(v||1)),n=v/p;return(n<=2?2:n<=5?5:10)*p};
const legs={};
function leg(id,items){const k=items.map(i=>i.join()).join('|');if(legs[id]===k)return;legs[id]=k;$(id).innerHTML=items.map(([n,c])=>`<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}
function charts(){
 const cons=net.nodes.filter(isCons).slice(0,8);
 leg('#eleg-u',[...cons.map((n,i)=>[n.name,COL[i]]),['limite ±10 %','#e5484d']]);
 chart($('#ec-u'),cons.map((n,i)=>[p=>p.u[n.id],COL[i]]),80,120,[90,110]);
 const R=st.R,items=[...net.nodes.filter(n=>n.type==='tr'),...net.edges].map(o=>[o,(o.type?R.n[o.id]?.ld:R.e[o.id]?.ld)||0]).sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[0]);
 leg('#eleg-l',[...items.map((o,i)=>[o.name,COL[i]]),['100 %','#e5484d']]);
 let mx=100;for(const p of st.hist)for(const o of items)mx=Math.max(mx,p.l[o.id]||0);
 chart($('#ec-l'),items.map((o,i)=>[p=>p.l[o.id]??null,COL[i]]),0,nice(mx*1.1),[100]);
 let mp=50,mn=0;for(const p of st.hist){mp=Math.max(mp,p.pc,p.pv,p.pi);mn=Math.min(mn,p.pi)}
 const K=mp>=3000?1000:1;$('#ec-p-u').textContent=K>1?'MW':'kW';
 chart($('#ec-p'),[[p=>p.pc/K,'#e5484d'],[p=>p.pv/K,'#14b8a6'],[p=>p.pi/K,'#2f80ed']],mn<0?-nice(-mn/K):0,nice(mp/K),[]);
}

/* ---------- panel ---------- */
function ctrls(o,isE){
 const p=o.p,L=[],S=(k,l,u,mn,mx,s,d)=>L.push({t:'r',k,l,u,mn,mx,s,d}),Sel=(k,l,opts)=>L.push({t:'s',k,l,opts}),C=(k,l)=>L.push({t:'c',k,l});
 if(isE){const v=common(N(o.a),N(o.b));Sel('kind','Tip',[['LEA','Linie aeriană (LEA)'],['cab','Cablu subteran']]);S('len','Lungime','km',0,v>=100?100:v>=10?40:2,v<1?0.01:0.1,2);const [mn,mx]=crange(v,p.kind);S('imax','Curent admisibil','A',mn,mx,5,0);L.push({t:'i'});return L}
 switch(o.type){
 case 'src':Sel('un','Tensiune nominală',[[110,'110 kV'],[20,'20 kV']]);S('k','Tensiune la sursă','% din Un',90,110,0.5,1);break;
 case 'bus':Sel('un','Nivel de tensiune',[[110,'110 kV'],[20,'20 kV'],[0.4,'0,4 kV']]);S('w','Lungime bară (pe desen)','px',80,600,10,0);break;
 case 'tr':{const hv=p.kind==='110/20';Sel('kind','Tip',[['110/20','110/20 kV (stație)'],['20/0.4','20/0,4 kV (post de transformare)']]);S('sn','Putere nominală','kVA',hv?10000:100,hv?63000:1600,hv?1000:10,0);S('uk','Tensiune de scurtcircuit uk','%',3,14,0.5,1);S('tap','Plot ('+(hv?'1,25':'2,5')+' % / treaptă)','',hv?-8:-2,hv?8:2,1,0);S('dpk','Pierderi în scurtcircuit ΔPsc','kW',hv?20:1,hv?800:25,hv?5:0.1,1);S('dp0','Pierderi la mers în gol ΔP0','kW',hv?5:0.1,hv?120:3,hv?1:0.05,2);S('i0','Curent de mers în gol i0','%',hv?0.1:0.2,hv?2:3,hv?0.05:0.1,2);L.push({t:'n',x:'ΔPsc, ΔP0 și i0 se pun automat după puterea nominală. Dacă îi modifici, rămân cum i-ai setat.'});break}
 case 'case':S('nr','Număr de case','',1,200,1,0);S('kw','Putere vârf pe casă','kW',0.5,8,0.1,1);C('pv','Case cu panouri fotovoltaice');if(p.pv)S('kwp','Putere PV pe casă','kWp',1,15,0.5,1);S('cos','Factor de putere','',0.8,1,0.01,2);break;
 case 'bloc':S('et','Număr de etaje','',1,20,1,0);S('ap','Apartamente pe etaj','',1,10,1,0);S('kw','Putere vârf pe apartament','kW',0.5,6,0.1,1);C('pv','Panouri fotovoltaice pe acoperiș');if(p.pv)S('kwp','Putere PV','kWp',5,400,5,0);S('cos','Factor de putere','',0.8,1,0.01,2);break;
 case 'pv':{const [mn,mx,st2]=PRANGE(p.un);Sel('un','Racordat la',UNS.pv.map(v=>[v,fmtN(v)]));S('kwp','Putere instalată','kWp',mn,mx,st2,0);break}
 case 'school':case 'univ':case 'office':case 'shop':case 'mall':case 'factory':case 'dc':case 'hosp':case 'police':case 'fire':case 'admin':{const [mn,mx,st2]=PRANGE(p.un);if(UNS[o.type].length>1)Sel('un','Racordat la',UNS[o.type].map(v=>[v,fmtN(v)]));S('pk','Putere vârf','kW',mn,mx,st2,0);S('cos','Factor de putere','',0.8,1,0.01,2);L.push({t:'n',x:NOTE[o.type]});break}
 case 'bess':{const [mn,mx,st2]=PRANGE(p.un),cr=p.un>=100?[5000,400000,1000]:p.un>=10?[200,40000,100]:[20,2000,10];Sel('un','Racordat la',UNS.bess.map(v=>[v,fmtN(v)]));S('pn','Putere nominală','kW',mn,mx,st2,0);S('cap','Capacitate','kWh',cr[0],cr[1],cr[2],0);Sel('mode','Mod de funcționare',[['auto','Automat: încarcă din surplus și noaptea, descarcă seara'],['sch','Program fix: încarcă 0–6, descarcă 17–22']]);L.push({t:'n',x:NOTE.bess});break}
 case 'wind':case 'chp':case 'nuc':case 'hydro':{const [mn,mx,st2]=o.type==='nuc'?[50000,1400000,1000]:PRANGE(p.un);if(UNS[o.type].length>1)Sel('un','Racordat la',UNS[o.type].map(v=>[v,fmtN(v)]));S('pn','Putere instalată','kW',mn,mx,st2,0);if(o.type!=='wind')S('sp','Putere cerută de dispecer','%',0,100,5,0);if(o.type!=='wind')S('uset','Tensiune impusă (nod PU)','% din Un',95,110,0.5,1);if(o.type==='hydro')C('peak','Produce mai mult la vârful de sarcină');L.push({t:'n',x:NOTE[o.type]});break}
 case 'ind':{const m=p.un>=10;Sel('un','Racordat la',[[20,'20 kV'],[0.4,'0,4 kV']]);S('pk','Putere vârf','kW',m?200:10,m?10000:800,m?50:5,0);Sel('prof','Program de lucru',[['com','Comercial (ziua)'],['ind','Industrial (3 schimburi)']]);S('cos','Factor de putere','',0.8,1,0.01,2);break}
 }
 return L;
}
const outTxt=(c,v)=>(c.u==='kW'||c.u==='kWp')&&v>=1000?f(v/1000,v>=10000?0:1)+' '+(c.u==='kW'?'MW':'MWp'):f(v,c.d)+(c.u?' '+c.u:'');
function conInfo(o){
 if(o.type==='bus')return 'Bara poate fi de 110 kV, 20 kV sau 0,4 kV.';
 if(o.type==='tr')return 'Se leagă cu partea de sus la '+fmtN(volts(o)[0])+' și cu partea de jos la '+fmtN(volts(o)[1])+'.';
 if(o.type==='src')return 'Sistemul poate fi de 110 kV sau 20 kV.';
 const u=UNS[o.type]||[0.4];return 'Se racordează la: '+u.map(fmtN).join(' sau ')+'.'+(u.length>1?' Alegi mai jos.':'');
}
const NOTE={bess:'Bateriile stochează energie când e în plus (de exemplu de la PV la prânz) sau noaptea și o dau înapoi la vârful de seară. Se leagă doar la o bară; din bară pleacă liniile spre producători și consumatori. Randament dus-întors ≈ 90 %.',hosp:'Funcționează non-stop: săli de operații, aparatură medicală, climatizare. E consumator vital: în realitate are două alimentări din rețea și grup electrogen de rezervă.',police:'Program non-stop, cu consum mai mare ziua: birouri, servere, comunicații. Are de regulă și sursă de rezervă.',fire:'Program non-stop. Consumul crește puțin ziua (ateliere, încărcarea echipamentelor). Are sursă de rezervă, ca să poată interveni și în pana de curent.',admin:'Primării, prefecturi, ministere: consum mare în timpul programului (8–16), aproape nimic noaptea și în weekend.',school:'Consum mare dimineața și la prânz, aproape nimic seara.',univ:'Program lung: cursuri, laboratoare, cămine.',office:'Vârf în timpul programului (8–18), climatizare și calculatoare.',shop:'Deschis ziua, consum mic.',mall:'Vârf după-amiaza și seara, multă climatizare și iluminat.',factory:'Lucrează în 3 schimburi: consum aproape constant.',dc:'Consum aproape constant, zi și noapte: servere și răcire. Un centru de date AI mare trece ușor de 30–100 MW.',
 wind:'Produce după vânt, care se schimbă de la oră la oră. O turbină modernă are cam 3–5 MW.',chp:'Produce constant energie electrică și căldură pentru oraș (termoficare). Dispecerul îi setează puterea.',nuc:'Produce constant la putere maximă. În realitate, unitățile mari (ca la Cernavodă, ~700 MW) se racordează la 400 kV; aici rețeaua are doar 110 kV, de aceea implicit e un reactor modular mic (SMR, 77 MW).',hydro:'Pornește și oprește repede, de aceea e folosită să acopere vârfurile de consum.'};
const chtml=(c,p)=>c.t==='r'?`<label class="pr"><span>${c.l}</span><output data-o="${c.k}">${outTxt(c,p[c.k])}</output><input type="range" data-k="${c.k}" min="${c.mn}" max="${c.mx}" step="${c.s}" value="${p[c.k]}"></label>`
 :c.t==='s'?`<label class="psel"><span>${c.l}</span><select data-k="${c.k}">${c.opts.map(([v,l])=>`<option value="${v}"${String(p[c.k])===String(v)?' selected':''}>${l}</option>`).join('')}</select></label>`
 :c.t==='n'?`<p class="pinfo">${c.x}</p>`:c.t==='i'?`<p class="pinfo" id="pinfo">${cinfo(selObj())}</p>`:`<label class="pchk"><input type="checkbox" data-k="${c.k}"${p[c.k]?' checked':''}><span>${c.l}</span></label>`;
function cinfo(e){if(!e||!e.a)return '';const v=common(N(e.a),N(e.b)),o=fromI(v,e.p.kind,e.p.imax);return `Echivalent ≈ <b>${o.sec}</b><br>R = ${f(e.p.r,3)} Ω/km · X = ${f(e.p.x,3)} Ω/km<br>B = ${f(o.b,1)} µS/km · G = 0${o.b?'':' (neglijabil la joasă tensiune)'}${e.p.auto?'<br>Dimensionată automat după curentul nominal al transformatorului.':''}`}
const selObj=()=>sel?(sel.k==='e'?E(sel.id):N(sel.id)):null;
function panel(){
 const el=$('#epanel'),o=selObj();
 if(sel&&!o)sel=null;
 if(!sel){
  el.innerHTML=`<h3>Rețeaua ta</h3><p class="psum">${net.nodes.length} elemente, ${net.edges.length} linii. Atinge un element sau o linie ca să-i setezi parametrii.</p>
  <label class="pr"><span>Nebulozitate (pentru tot PV-ul)</span><output data-o="cloud">${f(st.cloud,2)}</output><input type="range" data-g="cloud" min="0" max="1" step="0.05" value="${st.cloud}"></label>
  <ol class="help"><li>Adaugă elemente din bara de deasupra schemei. Le muți trăgându-le cu degetul.</li><li>Apasă <b>Conectează</b>, apoi atinge două elemente (sau trage de la unul la altul). Se pune o linie, cu întrerupător lângă bară.</li><li>O bară nouă își ia singură tensiunea elementului de care o legi. Între niveluri diferite (110 / 20 / 0,4 kV) pui un transformator.</li><li>Linie <b>plină</b> = linie aeriană (LEA). Linie <b>dublă</b> = cablu subteran. Tipul liniilor noi îl alegi lângă „Conectează”, iar pe cele existente le schimbi din panou.</li><li>Pornește simularea și joacă-te cu parametrii, întrerupătoarele și defectele.</li></ol>
  <p class="psum">Rețeaua se salvează singură în acest browser.</p>`;
  return;
 }
 const isE=sel.k==='e',C=ctrls(o,isE);if(!isE)C.unshift({t:'n',x:'<b>'+conInfo(o)+'</b>'});
 const title=isE?'Linie '+(o.p.kind==='LEA'?'aeriană':'în cablu'):TYPES[o.type].n;
 el.innerHTML=`<h3>${title}</h3><label class="nm"><span>Nume</span><input id="pname" maxlength="40" value="${esc(o.name)}"></label>${C.map(c=>chtml(c,o.p)).join('')}<div id="plive" class="live"></div><div class="acts">${isE?'<button id="pcb"></button>':''}<button id="pdel">Șterge</button></div>`;
 live();
}
function row(l,v,c){return `<span>${l}</span><b${c?` class="${c}"`:''}>${v}</b>`}
function live(){
 const el=$('#plive');if(!el||!sel)return;const R=st.R,o=selObj();if(!o)return;
 let h='';
 if(sel.k==='e'){const r=R.e[o.id];const a=N(o.a),b=N(o.b);
  h+=row('Leagă',esc(a.name)+' – '+esc(b.name))+row('Nivel de tensiune',fmtN(common(a,b)))+row('Întrerupător',o.cb?'închis':'deschis',o.cb?'':'warn');
  if(r&&r.on)h+=row('Curent',f(r.I,0)+' A',r.ld>100?'bad':'')+row('Încărcare',f(r.ld,0)+' %',r.ld>100?'bad':r.ld>90?'warn':'')+row('Putere transportată',f(Math.abs(r.P),0)+' kW')+row('Pierderi',f(r.loss,1)+' kW')+((st.R.qc||{})[o.id]>=0.5?row('Reactiv capacitiv',f(st.R.qc[o.id],0)+' kvar'):'');
  else h+=row('Stare',r&&r.loop?'buclă (tratată ca deschisă)':'fără tensiune','warn');
  const b2=$('#pcb');if(b2)b2.textContent=o.cb?'Deschide întrerupătorul':'Închide întrerupătorul';
 }else{const r=R.n[o.id];
  if(!r.on)h+=row('Stare','fără tensiune','warn');
  else{
   const pu=r.U/r.lvl*100,c=pu<90||pu>110?'bad':'';
   if(o.type==='tr')h+=row('Încărcare',f(r.ld,0)+' %',r.ld>100?'bad':r.ld>90?'warn':'')+row('Putere',f(Math.hypot(r.fp,r.fq),0)+' kVA')+row('Tensiune intrare',fmtU(r.U));
   else h+=row('Tensiune',fmtU(r.U),c)+row('Față de nominal',f(pu,1)+' %',c);
   if(r.lvl<1&&o.type!=='tr')h+=row('Fază-nul',f(r.U*1000/Math.sqrt(3),0)+' V',c);
   if(o.type==='bess'){const sc=st.soc[o.id]??o.p.cap/2;h+=row('Stare',r.pv>0.5?'descarcă '+fmtP(r.pv):r.pl>0.5?'încarcă '+fmtP(r.pl):'în așteptare')+row('Nivel de încărcare',f(o.p.cap?sc/o.p.cap*100:0,0)+' %')+row('Energie stocată',f(sc,0)+' / '+f(o.p.cap,0)+' kWh')}
   else if(isGen(o)){const pn=o.type==='pv'?o.p.kwp:o.p.pn;h+=row('Producție',fmtP(r.pv))+row('Putere instalată',fmtP(pn))+row('Folosită la',f(pn?r.pv/pn*100:0,0)+' %');if(o.type==='wind')h+=row('Vânt',['calm','slab','moderat','puternic'][Math.min(3,Math.floor(nz.w*4))]);if(o.type==='wind')h+=row('Turbine (~3 MW)',String(Math.max(1,Math.round(pn/3000))));if(['chp','nuc','hydro'].includes(o.type)){const [qn,qx]=QLIM(o);h+=row('Q min / Q max (export)',fmtP(qn).replace(' kW',' kvar').replace(' MW',' Mvar')+' / '+fmtP(qx).replace(' kW',' kvar').replace(' MW',' Mvar'))}}
   else if(isCons(o)){if(r.pl)h+=row('Consum',fmtP(r.pl));if(hasPV(o))h+=row('Producție PV',fmtP(r.pv));h+=row(r.P<0?'Injectează în rețea':'Ia din rețea',fmtP(Math.abs(r.P)))}
   if(o.type==='bloc')h+=row('Apartamente',String(o.p.et*o.p.ap));
   if(o.type==='src'||o.type==='bus')h+=row('Putere care trece',f(r.fp,0)+' kW');
  }}
 el.innerHTML=h;
}
const panelEl=$('#epanel');
panelEl.addEventListener('input',e=>{
 const t=e.target;
 if(t.dataset.g){st.cloud=+t.value;panelEl.querySelector('[data-o=cloud]').textContent=f(st.cloud,2);return}
 if(t.id==='pname'){const o=selObj();if(o){snap('name'+o.id);o.name=t.value||'?';draw();save();cleanF()}return}
 if(t.type!=='range')return;
 const o=selObj();if(!o)return;const k=t.dataset.k;snap(k+o.id);o.p[k]=+t.value;
 if(sel.k==='e'&&k==='imax'){const v=common(N(o.a),N(o.b)),r=fromI(v,o.p.kind,o.p.imax);Object.assign(o.p,{r:r.r,x:r.x});o.p.auto=0;const pi=$('#pinfo');if(pi)pi.innerHTML=cinfo(o)}
 if(o.type==='tr'&&['dpk','dp0','i0'].includes(k))o.p.la=0;
 if(o.type==='tr'&&k==='sn'){sizeLinks(o);if(o.p.la){trLoss(o,1);for(const kk of ['dpk','dp0','i0']){const el=panelEl.querySelector(`[data-k="${kk}"]`),ou=panelEl.querySelector(`[data-o="${kk}"]`),cc=ctrls(o,false).find(c=>c.k===kk);if(el)el.value=o.p[kk];if(ou&&cc)ou.textContent=outTxt(cc,o.p[kk])}}}
 const c=ctrls(o,sel.k==='e').find(c=>c.k===k);panelEl.querySelector(`[data-o="${k}"]`).textContent=outTxt(c,o.p[k]);
 st.R=compute();draw();save();
});
panelEl.addEventListener('change',e=>{
 const t=e.target,o=selObj();if(!o||!t.dataset.k||t.type==='range')return;
 snap();const k=t.dataset.k,p=o.p,isE=sel.k==='e';
 const v=t.type==='checkbox'?(t.checked?1:0):(isNaN(+t.value)?t.value:+t.value);p[k]=v;
 if(isE&&k==='kind'){const vv=common(N(o.a),N(o.b)),[mn,mx]=crange(vv,v),r2=fromI(vv,v,Math.min(mx,Math.max(mn,p.imax)));if(r2.imax!==p.imax)toast('Curentul admisibil a fost adus la '+r2.imax+' A, cât permite '+(v==='LEA'?'o linie aeriană':'un cablu')+' la '+fmtN(vv)+'.');Object.assign(p,{imax:r2.imax,r:r2.r,x:r2.x});if(p.auto){const t=[N(o.a),N(o.b)].find(n=>n.type==='tr');sizeLinks(t)}}
 if(o.type==='tr'&&k==='kind'){const hv=v==='110/20';Object.assign(p,{sn:hv?25000:630,uk:hv?10:4.5,tap:0});trLoss(o,1)}
 if(k==='un'&&!isE)setUn(o,v);
 for(const c of ctrls(o,isE))if(c.t==='r')p[c.k]=Math.min(c.mx,Math.max(c.mn,Number.isFinite(+p[c.k])?+p[c.k]:c.mn));
 if(!isE){const bad=net.edges.filter(x=>(x.a===o.id||x.b===o.id)&&common(N(x.a),N(x.b))==null);if(bad.length){net.edges=net.edges.filter(x=>!bad.includes(x));toast('Am șters '+bad.length+' linie/linii care nu se mai potriveau ca tensiune.')}}
 if(o.type==='tr')sizeLinks(o);
 cleanF();st.R=compute();draw();panel();save();
});
panelEl.addEventListener('click',e=>{
 if(e.target.id==='pdel')delSel();
 if(e.target.id==='pcb'){const o=selObj();if(o)toggleCB(o)}
});
function delSel(){
 const o=selObj();if(!o)return;snap();
 if(sel.k==='e')net.edges=net.edges.filter(x=>x!==o);
 else{net.nodes=net.nodes.filter(x=>x!==o);net.edges=net.edges.filter(x=>x.a!==o.id&&x.b!==o.id)}
 sel=null;cleanF();st.R=compute();draw();panel();save();
}
function toggleCB(e){e.cb=e.cb?0:1;log('Manevră: întrerupătorul liniei '+e.name+(e.cb?' închis':' deschis')+'.');faultOn(e);st.R=compute();upd();save()}

/* ---------- interaction ---------- */
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),3000)};
const sn=v=>Math.round(v/10)*10;
const world=(cx,cy)=>{const r=ws.getBoundingClientRect();return{x:(cx-r.left-view.tx)/view.z,y:(cy-r.top-view.ty)/view.z}};
let drag=null,pinch=null;const pts=new Map();
ws.addEventListener('pointerdown',e=>{
 pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 try{ws.setPointerCapture(e.pointerId)}catch(_){}
 if(pts.size===2){const [a,b]=[...pts.values()];drag=null;pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:view.z,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,tx:view.tx,ty:view.ty};return}
 const cb=e.target.closest('[data-cb]'),nd=e.target.closest('[data-n]'),ed=e.target.closest('[data-e]');
 drag={sx:e.clientX,sy:e.clientY,moved:false,cb:cb?.dataset.cb,node:nd?.dataset.n,edge:ed?.dataset.e,tx:view.tx,ty:view.ty};
 if(drag.node){const n=N(drag.node),w=world(e.clientX,e.clientY);drag.nx=n.x;drag.ny=n.y;drag.wx=w.x;drag.wy=w.y}
});
ws.addEventListener('pointermove',e=>{
 if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch&&pts.size===2){const [a,b]=[...pts.values()],r=ws.getBoundingClientRect(),z=Math.min(3,Math.max(0.3,pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d)),cx=(a.x+b.x)/2-r.left,cy=(a.y+b.y)/2-r.top,wx=(pinch.cx-r.left-pinch.tx)/pinch.z,wy=(pinch.cy-r.top-pinch.ty)/pinch.z;view.z=z;view.tx=cx-wx*z;view.ty=cy-wy*z;applyView();return}
 if(!drag)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
 if(!drag.moved){if(Math.hypot(dx,dy)<(e.pointerType==='mouse'?5:12))return;drag.moved=true;if(drag.node&&!drag.cb&&!conn)snap()}
 if(drag.node&&conn){drawRubber(e);return}
 if(drag.node&&!drag.cb){const n=N(drag.node),w=world(e.clientX,e.clientY);n.x=sn(drag.nx+w.x-drag.wx);n.y=sn(drag.ny+w.y-drag.wy);draw()}
 else{view.tx=drag.tx+dx;view.ty=drag.ty+dy;applyView()}
});
const endP=e=>{
 pts.delete(e.pointerId);if(pts.size<2)pinch=null;
 const d=drag;drag=null;if(!d)return;
 if(d.moved){
  if(d.node&&conn){$('#rub')?.remove();const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-n]');if(t&&t.dataset.n!==d.node){connect(N(d.node),N(t.dataset.n));connA=null;draw()}else toast('Trage până peste al doilea element.');return}
  if(d.node)save();return}
 if(d.cb){const x=E(d.cb);if(x)toggleCB(x);return}
 if(d.node){
  if(conn){
   if(!connA){connA=d.node;draw();toast('Acum atinge al doilea element.');return}
   if(connA===d.node){connA=null;draw();return}
   connect(N(connA),N(d.node));connA=null;draw();return;
  }
  sel={k:'n',id:d.node};draw();panel();return;
 }
 if(d.edge){sel={k:'e',id:d.edge};draw();panel();return}
 if(connA){connA=null}sel=null;draw();panel();
};
ws.addEventListener('pointerup',endP);ws.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);pinch=null;drag=null});
ws.addEventListener('wheel',e=>{e.preventDefault();const r=ws.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top,z=Math.min(3,Math.max(0.3,view.z*Math.exp(-e.deltaY*0.0015)));view.tx=mx-(mx-view.tx)*z/view.z;view.ty=my-(my-view.ty)*z/view.z;view.z=z;applyView()},{passive:false});
function drawRubber(e){const n=N(drag.node),w=world(e.clientX,e.clientY);let r=$('#rub');if(!r){r=document.createElementNS('http://www.w3.org/2000/svg','line');r.id='rub';r.setAttribute('class','rub');vp.appendChild(r)}r.setAttribute('x1',n.x);r.setAttribute('y1',n.y);r.setAttribute('x2',w.x);r.setAttribute('y2',w.y)}
function zoom(k){const r=ws.getBoundingClientRect(),mx=r.width/2,my=r.height/2,z=Math.min(3,Math.max(0.3,view.z*k));view.tx=mx-(mx-view.tx)*z/view.z;view.ty=my-(my-view.ty)*z/view.z;view.z=z;applyView()}
const OPTS={bus:[110,20,0.4],src:[110,20],...UNS};
function adapt(n,o){
 if(net.edges.some(e=>e.a===n.id||e.b===n.id))return '';
 if(n.type==='tr'){const vo=volts(o),k=vo.includes(110)?'110/20':vo.includes(0.4)?'20/0.4':'';if(!k||k===n.p.kind)return '';const hv=k==='110/20';n.p.kind=k;Object.assign(n.p,{sn:hv?25000:630,uk:hv?10:4.5,tap:0});return n.name+' a devenit transformator '+(hv?'110/20 kV':'20/0,4 kV')+'.'}
 if(!OPTS[n.type])return '';
 let c=volts(o);
 if(o.type==='tr'){const used=net.edges.filter(e=>e.a===o.id||e.b===o.id).map(e=>common(N(e.a),N(e.b)));const fr=c.filter(v=>!used.includes(v));if(fr.length)c=fr}
 const v=c.find(v=>OPTS[n.type].includes(v));if(v==null)return '';
 setUn(n,v);
 return n.name+' a fost setat(ă) la '+fmtN(v)+'.';
}
const free=n=>!net.edges.some(e=>e.a===n.id||e.b===n.id);
function smart(n,o){
 if(!free(n))return '';
 if(o.type==='tr'&&OPTS[n.type]){
  const [hv,lv]=volts(o),used=net.edges.filter(e=>e.a===o.id||e.b===o.id).map(e=>common(N(e.a),N(e.b)));
  let w=n.y<o.y?hv:lv;if(used.includes(w)&&!used.includes(w===hv?lv:hv))w=w===hv?lv:hv;
  if(!OPTS[n.type].includes(w)||n.p.un===w)return '';
  setUn(n,w);
  return n.name+' a fost setat(ă) la '+fmtN(w)+' ('+(w===hv?'partea de sus':'partea de jos')+' a lui '+o.name+').';
 }
 if(n.type==='tr'&&o.type!=='tr'){
  const vo=volts(o)[0],above=o.y<n.y,k=above?(vo>=100?'110/20':vo>=10?'20/0.4':''):(vo>=10&&vo<100?'110/20':vo<1?'20/0.4':'');
  if(!k||k===n.p.kind)return '';
  const hv=k==='110/20';n.p.kind=k;Object.assign(n.p,{sn:hv?25000:630,uk:hv?10:4.5,tap:0});
  return n.name+' a devenit transformator '+(hv?'110/20 kV':'20/0,4 kV')+'.';
 }
 return '';
}
function ratedP(n){const p=n.p;switch(n.type){case 'case':return Math.max(p.nr*p.kw*0.8,p.pv?p.nr*p.kwp:0);case 'bloc':return Math.max(p.et*p.ap*p.kw*0.9,p.pv?p.kwp:0);case 'pv':return p.kwp;default:return p.pn||p.pk||0}}
function sizeEnd(e,a,b,v){
 const n=isCons(a)?a:isCons(b)?b:null;if(!n||e.p.auto)return;
 const need=ratedP(n)/(Math.sqrt(3)*v*0.9)*1.25;
 let [mn,mx]=crange(v,e.p.kind);if(need>mx&&e.p.kind==='LEA'){if(newKind==='LEA')toast('Atenție: o linie aeriană la '+fmtN(v)+' duce cel mult '+mx+' A, iar '+n.name+' are nevoie de ~'+Math.round(need)+' A.');else{e.p.kind='cab';[mn,mx]=crange(v,'cab')}}
 if(need<=e.p.imax)return;
 const o=fromI(v,e.p.kind,Math.min(mx,Math.max(mn,need)));Object.assign(e.p,{imax:o.imax,r:o.r,x:o.x});
}
function connect(a,b){
 if(!a||!b)return;
 if(net.edges.some(e=>(e.a===a.id&&e.b===b.id)||(e.a===b.id&&e.b===a.id))){toast('Cele două elemente sunt deja legate.');return}
 {const bs=[a,b].find(n=>n.type==='bess'),ot=bs===a?b:a;if(bs){if(ot.type!=='bus'){toast('Sistemul de stocare se leagă doar la o bară. Din bară pleacă apoi liniile spre centrale și spre consumatori.');return}if(net.edges.some(e=>e.a===bs.id||e.b===bs.id)){toast('Sistemul de stocare are deja o legătură la bară.');return}}}
 if(isCons(a)&&isCons(b)){toast('Leagă consumatorii la o bară sau la un transformator, nu între ei.');return}
 snap();const [p1,p2]=a.type==='tr'?[b,a]:[a,b];let msg=smart(p1,p2)||smart(p2,p1),v=common(a,b);
 if(v==null){msg=adapt(b,a)||adapt(a,b);v=common(a,b)}
 if(v==null&&msg){undo.length&&(net=JSON.parse(undo[undo.length-1]));}
 if(v==null){undo.pop();const va=volts(a).map(fmtN).join('/'),vb=volts(b).map(fmtN).join('/');toast(`Nu poți lega direct ${va} cu ${vb}. Pune un transformator între ele.`);return}
 const e=mkEdge(a,b);sizeEnd(e,a,b,v);sel={k:'e',id:e.id};log('Linie nouă '+e.name+': '+a.name+' – '+b.name+'.');
 toast((msg?msg+' ':'')+'Am pus linia '+e.name+' ('+fmtN(v)+') cu întrerupător.');draw();
 st.R=compute();panel();save();
}
function addNode(type){
 snap();const r=ws.getBoundingClientRect(),w=world(r.left+r.width/2,r.top+r.height/2);
 const [tw,th]=SZ({type,p:TYPES[type].def()}),free=(x,y)=>!net.nodes.some(n=>{const [w2,h2]=SZ(n);return Math.abs(n.x-x)<(w2+tw)/2+30&&Math.abs(n.y-y)<(h2+th)/2+60});
 let x=sn(w.x),y=sn(w.y);
 search:for(let r=0;r<30;r++)for(let i=-r;i<=r;i++)for(const [dx,dy] of [[i,-r],[i,r],[-r,i],[r,i]]){const cx=sn(w.x+dx*60),cy=sn(w.y+dy*60);if(free(cx,cy)){x=cx;y=cy;break search}}
 const n=mkNode(type,x,y);sel={k:'n',id:n.id};st.R=compute();draw();panel();save();const r2=ws.getBoundingClientRect(),px=x*view.z+view.tx,py=y*view.z+view.ty;if(px<20||py<20||px>r2.width-20||py>r2.height-20){view.tx+=r2.width/2-px;view.ty+=r2.height/2-py;applyView()}
 toast('Am adăugat: '+TYPES[type].n+'. '+conInfo(n)+' Trage-l unde vrei, apoi conectează-l.');
}
let pcat='net';
function pal(){$('#pal').innerHTML=({net:CAT_NET,gen:CAT_GEN,cons:CAT_CONS})[pcat].map(k=>`<button data-add="${k}" title="${(UNS[k]||(k==='case'||k==='bloc'?[0.4]:[])).map(fmtN).join(' / ')}"><i style="background:var(--${TYPES[k].c})"></i>${TYPES[k].n}<small>${(UNS[k]||(k==='case'||k==='bloc'?[0.4]:k==='tr'?['110/20','20/0,4']:k==='bus'||k==='src'?['orice']:[])).map(v=>typeof v==='number'?fmtN(v):v).join(' · ')}</small></button>`).join('');$$('#palcat button').forEach(b=>b.classList.toggle('on',b.dataset.c===pcat))}
$('#palcat').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b){pcat=b.dataset.c;pal()}});pal();
$('#pal').addEventListener('click',e=>{const b=e.target.closest('[data-add]');if(b)addNode(b.dataset.add)});
$('#ekind').addEventListener('change',e=>{newKind=e.target.value});
$('#econn').addEventListener('click',()=>{conn=!conn;connA=null;$('#econn').classList.toggle('on',conn);$('#econn').textContent=conn?'Gata cu conectarea':'Conectează';draw();if(conn)toast('Atinge un element, apoi pe al doilea. Sau trage cu degetul de la unul la altul.')});
$('#eundo').addEventListener('click',()=>{const s=undo.pop();if(!s){toast('Nu mai am ce anula.');return}net=JSON.parse(s);sel=null;connA=null;cleanF();st.R=compute();draw();panel();save()});
$('#efit').addEventListener('click',fit);
if(innerWidth<600){$('#bal').classList.add('min');$('#bal .bh').setAttribute('aria-expanded','false')}
$('#bal .bh').addEventListener('click',e=>{const b=$('#bal');b.classList.toggle('min');e.currentTarget.setAttribute('aria-expanded',String(!b.classList.contains('min')))});$('#ezin').addEventListener('click',()=>zoom(1.25));$('#ezout').addEventListener('click',()=>zoom(0.8));
$('#eex').addEventListener('click',()=>{snap();example();sel=null;st.F={};st.pvOff={};renderFaults();prefill();draw();panel();fit();save();toast('Am încărcat rețeaua exemplu. Butonul „Anulează” o aduce înapoi pe a ta.')});
$('#eclr').addEventListener('click',()=>{snap();net={nodes:[],edges:[],seq:{},uid:net.uid};sel=null;st.F={};st.pvOff={};renderFaults();st.R=compute();draw();panel();save();toast('Pagină goală. Începe cu o sursă de 110 kV. „Anulează” aduce rețeaua înapoi.')});
$('#eplay').addEventListener('click',e=>{st.run=!st.run;if(st.run)st.started=true;window.runBtn(e.currentTarget,st.run,st.started)});
$$('.esp').forEach(b=>b.addEventListener('click',()=>{st.speed=+b.dataset.v;$$('.esp').forEach(x=>x.classList.toggle('on',x===b))}));
$('#ereset').addEventListener('click',()=>{st.soc={};st.bp={};st.t=0;st.hist=[];st.logs=[];st.F={};st.pvOff={};st.tm={};st.last={};for(const e of net.edges)e.cb=1;renderFaults();log('Simulare repornită de la ziua 1, ora 00:00.');step(0);upd();charts();save()});
$('#ecloseall').addEventListener('click',()=>{for(const e of net.edges)if(!e.cb){e.cb=1;log('Manevră: linia '+e.name+' închisă.');faultOn(e)}st.R=compute();upd();save()});
$('#eopenall').addEventListener('click',()=>{for(const e of net.edges.slice().reverse())if(e.cb){e.cb=0;log('Manevră: linia '+e.name+' deschisă.')}st.R=compute();upd();save()});

/* faults dialog */
function renderFaults(){
 const L=FL().filter(x=>st.F[x.k]);$('#efbox').hidden=!L.length;
 $('#eflist').innerHTML=L.map(x=>`<li><span>${esc(x.n)}<small>se repară singur în ~<b data-fr="${esc(x.k)}">${Math.ceil(st.F[x.k])}</b> min simulate</small></span><button data-r="${esc(x.k)}">Rezolvă</button></li>`).join('');
}
const closeD=()=>{$('#edlg').hidden=true;$('#efault').focus()};
$('#efault').addEventListener('click',()=>{
 const L=FL();
 $('#efopts').innerHTML=L.length?L.map(x=>`<label class="fc"><input type="checkbox" value="${esc(x.k)}"${st.F[x.k]?' checked disabled':''}><b>${esc(x.n)}${st.F[x.k]?' (deja activ)':''}</b><small>${esc(x.d)}</small></label>`).join(''):'<p>Rețeaua e goală: adaugă întâi elemente.</p>';
 $('#e-rep').value=st.rep;$('#eo-rep').textContent=st.rep+' min simulate';$('#edlg').hidden=false;
});
$('#edno').addEventListener('click',closeD);
$('#edlg').addEventListener('click',e=>{if(e.target.id==='edlg')closeD()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#edlg').hidden)closeD();if(e.key==='Escape')$('#imgdlg').hidden=true});
$('#e-rep').addEventListener('input',e=>{st.rep=+e.target.value;$('#eo-rep').textContent=st.rep+' min simulate'});
$('#edok').addEventListener('click',()=>{
 const L=FL();
 for(const i of $$('#efopts input:checked:not(:disabled)')){const x=L.find(x=>x.k===i.value);if(!x)continue;st.F[x.k]=st.rep;log('Defect: '+x.n+'.');for(const id of x.tr){const e=E(id);if(e)trip(e,'Protecția a declanșat linia '+e.name+'.')}}
 closeD();renderFaults();st.R=compute();upd();save();
});
$('#eflist').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b){resolve(b.dataset.r,false);st.R=compute();upd()}});
$('#efixall').addEventListener('click',()=>{for(const k in st.F)resolve(k,false);st.R=compute();upd()});
function renderLog(){$('#elog').innerHTML=st.logs.length?st.logs.map(([t,m])=>`<li><time>Z${Math.floor(t/1440)+1} ${hhmm(t)}</time>${esc(m)}</li>`).join(''):'<li>Niciun eveniment încă.</li>'}

/* ---------- export imagine ---------- */
let dl=null;try{window.claude?.use?.('downloads').then(d=>{dl=d}).catch(()=>{})}catch(_){}
async function exportImg(){
 const R=st.R||compute();if(!net.nodes.length){toast('Rețeaua e goală: adaugă întâi elemente.');return}
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(const n of net.nodes){const [w,h]=SZ(n);x0=Math.min(x0,n.x-w/2-30);x1=Math.max(x1,n.x+w/2+90);y0=Math.min(y0,n.y-h/2-30);y1=Math.max(y1,n.y+h/2+44)}
 const pad=30,HD=190,W=Math.max(760,x1-x0+pad*2),H=y1-y0+pad*2+HD+40;
 const src=vp,cl=src.cloneNode(true),os=[src,...src.querySelectorAll('*')],cs=[cl,...cl.querySelectorAll('*')];
 const P=['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','opacity','display','font-family','font-size','font-weight','text-anchor'];
 os.forEach((o,i)=>{const s=getComputedStyle(o);for(const p of P)cs[i].style.setProperty(p,s.getPropertyValue(p))});
 cl.querySelectorAll('.fl,.selr,.ehit,animateTransform').forEach(x=>x.remove());
 cl.setAttribute('transform',`translate(${pad-x0+(W-(x1-x0+pad*2))/2} ${pad-y0+HD})`);
 const bg=getComputedStyle($('.wsw')).backgroundColor,ink=getComputedStyle(document.body).color,mut=getComputedStyle($('.psum')||document.body).color;
 const imp=R.imp,lo=R.lossL+R.lossT,net2=R.pg-R.pc-lo,A=alarms(R),nb=A.filter(a=>a[0]==='b').length;
 const t=(x,y,s,sz,w,c,anc)=>`<text x="${x}" y="${y}" font-family="Barlow,Arial,sans-serif" font-size="${sz}" font-weight="${w||400}" fill="${c||ink}" text-anchor="${anc||'start'}">${esc(s)}</text>`;
 const rows=[[imp>=0?'Din sistem':'Trimis în sistem',fmtP(Math.abs(imp))],['Producători locali',fmtP(R.pg)],['Consum',fmtP(R.pc)],['Pierderi (linii + trafo)',fmtP(lo)],[net2>=0?'Surplus local':'Deficit local',(net2>=0?'+':'−')+fmtP(Math.abs(net2))]];
 let hd=t(pad,46,'Rețeaua mea',30,700)+t(pad,74,`ScadABC · Ziua ${Math.floor(st.t/1440)+1}, ora ${hhmm(st.t)} · ${net.nodes.length} elemente, ${net.edges.length} linii`,15,400,mut)
  +t(pad,104,nb?`Alarme active: ${nb}`:'Fără alarme: totul în parametri normali',15,700,nb?'#e5484d':'#0f8a7e');
 rows.forEach(([k,v],i)=>{const x=W-pad-300,y=40+i*24;hd+=t(x,y,k,15,400,mut)+t(W-pad,y,v,16,700,i===4?(net2>=0?'#0f8a7e':'#e5484d'):ink,'end')});
 hd+=`<line x1="${pad}" y1="${HD-26}" x2="${W-pad}" y2="${HD-26}" stroke="${mut}" stroke-opacity=".35"/>`;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="${bg}"/>${hd}${new XMLSerializer().serializeToString(cl)}${t(pad,H-16,'Creat cu ScadABC · model educațional simplificat',13,400,mut)}</svg>`;
 const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
 img.onload=()=>{const k=2,c=document.createElement('canvas');c.width=W*k;c.height=H*k;const x=c.getContext('2d');x.scale(k,k);x.drawImage(img,0,0);URL.revokeObjectURL(url);
  c.toBlob(b=>{const u=URL.createObjectURL(b);$('#imgout').src=u;$('#imgout').dataset.blob=u;window.__imgBlob=b;$('#imgdl').hidden=!dl;$('#imgmsg').textContent='';$('#imgdlg').hidden=false},'image/png')};
 img.onerror=()=>{URL.revokeObjectURL(url);toast('Nu am putut genera imaginea.')};
 img.src=url;
}
$('#eimg').addEventListener('click',exportImg);
/* ---------- export MATLAB ---------- */
const MLANG='ro';
const T=(ro,en)=>MLANG==='en'?en:ro;
const asc=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\x20-\x7e]/g,'').replace(/'/g,"''");
const nf=(x,d)=>{const v=Number(x)||0;return (Math.abs(v)<1e-12?0:v).toFixed(d)};
function matlabCode(){
 const R=st.R||compute(),h=(st.t/60)%24,ND=[],idx={},side={};
 const add=(key,o)=>{idx[key]=ND.length+1;ND.push(o)};
 const off=[];
 const root=R.root?N(R.root):null;
 // noduri: sursa prima
 const order=[...net.nodes].sort((a,b)=>(a.id===R.root?-1:0)-(b.id===R.root?-1:0));
 for(const n of order){
  const r=R.n[n.id];if(!r||!r.on){off.push(n.name);continue}
  if(n.type==='tr'){const [hv,lv]=volts(n);add(n.id+'|h',{nm:n.name+T(' (IT)',' (HV)'),tp:1,un:hv,pg:0,qg:0,pc:0,qc:0,us:1,qn:0,qx:0,u:r.U,cat:T('borna transformator','transformer terminal')});add(n.id+'|l',{nm:n.name+T(' (JT)',' (LV)'),tp:1,un:lv,pg:0,qg:0,pc:0,qc:0,us:1,qn:0,qx:0,u:NaN,cat:T('borna transformator','transformer terminal')});continue}
  const un=n.type==='src'?n.p.un:r.lvl,o={nm:n.name,tp:1,un,pg:0,qg:0,pc:0,qc:0,us:1,qn:0,qx:0,u:r.U,cat:TYPES[n.type].n};
  if(n.id===R.root){o.tp=3;o.us=r.U/un}
  else if(['chp','nuc','hydro'].includes(n.type)&&r.pv>0.5){o.tp=2;o.pg=r.pv/1000;o.us=(n.p.uset||100)/100;const [qn,qx]=QLIM(n);o.qn=qn/1000;o.qx=qx/1000}
  else{o.pg=r.pv/1000;o.pc=r.pl/1000;o.qc=(r.Q||0)/1000}
  add(n.id,o);
 }
 const key=(e,end)=>{const n=N(end);if(n.type!=='tr')return n.id;const v=common(N(e.a),N(e.b));return n.id+(Math.abs(v-volts(n)[0])<1e-6?'|h':'|l')};
 const LI=[],TR=[],offE=[];
 for(const e of net.edges){const i=idx[key(e,e.a)],k=idx[key(e,e.b)];if(!e.cb||!i||!k){offE.push(e.name+(e.cb?'':T(' (deschisa)',' (open)')));continue}
  LI.push({i,k,l:e.p.len,r:e.p.r,x:e.p.x,b:bOf(e),im:e.p.imax,nm:e.name+' '+(e.p.kind==='LEA'?T('LEA','OHL'):T('cablu','cable'))+' ('+N(e.a).name+' - '+N(e.b).name+')'})}
 for(const n of net.nodes){if(n.type!=='tr'||!idx[n.id+'|h'])continue;trLoss(n);const [hv,lv]=volts(n),stp=hv>=100?1.25:2.5;
  TR.push({i:idx[n.id+'|h'],k:idx[n.id+'|l'],sn:n.p.sn/1000,u1:hv,u2:lv,uk:n.p.uk,dpk:n.p.dpk,dp0:n.p.dp0,i0:n.p.i0,st:stp,tap:n.p.tap,nm:n.name})}
 const pad=(s,w)=>String(s).padStart(w);
 const tpn={1:'PQ',2:'PU',3:'EC'};
 const nodRows=ND.map((o,j)=>'  '+[pad(j+1,3),pad(o.tp,2),pad(nf(o.un,1),6),pad(nf(o.pg,4),9),pad(nf(o.qg,4),8),pad(nf(o.pc,4),9),pad(nf(o.qc,4),9),pad(nf(o.us,4),7),pad(nf(o.qn,3),8),pad(nf(o.qx,3),8),pad(isNaN(o.u)?'NaN':nf(o.u,o.un<1?4:3),9)].join(' ')+'   % '+tpn[o.tp]+' '+asc(o.nm)+' - '+asc(o.cat)).join('\n');
 const linRows=LI.map(l=>'  '+[pad(l.i,3),pad(l.k,3),pad(nf(l.l,3),8),pad(nf(l.r,4),8),pad(nf(l.x,4),8),pad(nf(l.b,2),8),pad(nf(l.im,0),6)].join(' ')+'   % '+asc(l.nm)).join('\n');
 const trRows=TR.map(t=>'  '+[pad(t.i,3),pad(t.k,3),pad(nf(t.sn,3),8),pad(nf(t.u1,1),6),pad(nf(t.u2,1),6),pad(nf(t.uk,2),6),pad(nf(t.dpk,2),8),pad(nf(t.dp0,2),7),pad(nf(t.i0,2),6),pad(nf(t.st,2),6),pad(t.tap,4)].join(' ')+'   % '+asc(t.nm)).join('\n');
 const names=ND.map(o=>"'"+asc(o.nm)+"'").join('; ...\n  ');
 const lnames=LI.map(l=>"'"+asc(l.nm)+"'").join('; ...\n  ');
 const tnames=TR.map(t=>"'"+asc(t.nm+' ('+t.u1+'/'+t.u2+' kV)')+"'").join('; ...\n  ');
 const day=Math.floor(st.t/1440)+1,tm=hhmm(st.t);
 const lossSite=(R.lossL+R.lossT)/1000;
 let out=`%% ScadABC - ${T('export retea pentru calculul regimului permanent','network export for steady-state load flow')}
% ${T('Generat automat din "Proiecteaza reteaua ta"','Generated automatically from "Design your network"')}, ${T('Ziua','Day')} ${day}, ${T('ora','time')} ${tm}
% ${T('Valorile de consum si productie sunt cele din simulare la acest moment.','Load and generation values are the simulation values at this moment.')}
% ${T('Ruleaza in MATLAB R2016b sau mai nou (scriptul are functii locale la final).','Runs in MATLAB R2016b or newer (the script has local functions at the end).')}
%
% ${T('Metode','Methods')}: Newton-Raphson ${T('si metoda decuplata rapida (MDR)','and the fast decoupled method (FDLF)')}
% ${T('Unitati relative: Sb = 100 MVA, Ub = tensiunea nominala a fiecarei trepte.','Per unit: Sb = 100 MVA, Ub = nominal voltage of each level.')}
${off.length?'% '+T('Elemente fara tensiune, neincluse','De-energised elements, not included')+': '+asc(off.join(', '))+'\n':''}${offE.length?'% '+T('Linii neincluse (deschise sau fara tensiune)','Lines not included (open or de-energised)')+': '+asc(offE.join(', '))+'\n':''}
clear; clc;
Sb  = 100;      % ${T('puterea de baza','base power')} [MVA]
tol = 1e-6;     % ${T('toleranta','tolerance')} [${T('u.r.','p.u.')}]
itMax = 30;     % ${T('numar maxim de iteratii','maximum number of iterations')}

%% 1. ${T('Datele nodurilor','Node data')}
% ${T('Tip nod','Node type')}: 1 = PQ (${T('consumator','load')}), 2 = PU (${T('generator','generator')}), 3 = EC (${T('echilibru','slack')})
% ${T('Coloane','Columns')}:
%  nr | ${T('tip','type')} | Un [kV] | Pg [MW] | Qg [Mvar] | Pc [MW] | Qc [Mvar] | Uimp [${T('u.r.','p.u.')}] | Qmin [Mvar] | Qmax [Mvar] | U_site [kV]
% Uimp ${T('conteaza doar la nodurile PU si EC. U_site = tensiunea calculata de site, pentru comparatie.','is used only for PV and slack nodes. U_site = voltage calculated by the website, for comparison.')}
noduri = [
${nodRows}
];
numeNoduri = { ...
  ${names}};

%% 2. ${T('Datele liniilor (schema in pi)','Line data (pi model)')}
% ${T('Coloane','Columns')}: ${T('nod i','node i')} | ${T('nod k','node k')} | L [km] | r0 [ohm/km] | x0 [ohm/km] | b0 [uS/km] | Imax [A]
linii = [
${linRows||'  % '+T('(nicio linie)','(no lines)')}
];
linii = reshape(linii, [], 7);
numeLinii = { ...
  ${lnames}};

%% 3. ${T('Datele transformatoarelor','Transformer data')}
% ${T('Coloane','Columns')}: ${T('nod IT','HV node')} | ${T('nod JT','LV node')} | Sn [MVA] | Un1 [kV] | Un2 [kV] | usc [%] | dPsc [kW] | dP0 [kW] | i0 [%] | ${T('treapta','step')} [%] | ${T('plot','tap')}
trafo = [
${trRows||'  % '+T('(niciun transformator)','(no transformers)')}
];
trafo = reshape(trafo, [], 11);
numeTrafo = { ...
  ${tnames}};

%% 4. ${T('Matricea admitantelor nodale','Nodal admittance matrix')}
n   = size(noduri,1);
tip = noduri(:,2);
Psp = (noduri(:,4) - noduri(:,6)) / Sb;   % ${T('puterea activa injectata','injected active power')} [${T('u.r.','p.u.')}]
Qsp = (noduri(:,5) - noduri(:,7)) / Sb;   % ${T('puterea reactiva injectata','injected reactive power')} [${T('u.r.','p.u.')}]
[Y, lat] = construiesteY(noduri, linii, trafo, Sb, false, numeLinii, numeTrafo);
format short g
fprintf('${T('Matricea admitantelor nodale Y [u.r.] - doar elementele nenule (Y e simetrica, se afiseaza triunghiul de sus)','Nodal admittance matrix Y [p.u.] - non-zero elements only (Y is symmetric, the upper triangle is shown)')}:\\n');
[ii, kk] = find(triu(Y));
for m = 1:numel(ii)
  fprintf('  Y(%2d,%2d) = %12.4f %+12.4fj   %s - %s\\n', ii(m), kk(m), real(Y(ii(m),kk(m))), imag(Y(ii(m),kk(m))), numeNoduri{ii(m)}, numeNoduri{kk(m)});
end
fprintf('\\n');

%% 5. Newton-Raphson
U  = ones(n,1); th = zeros(n,1);
ctrl = tip ~= 1;  U(ctrl) = noduri(ctrl,8);           % ${T('tensiuni impuse la PU si EC','voltage setpoints at PV and slack nodes')}
tipNR = tip;  QspNR = Qsp;
for runda = 1:5                                        % ${T('reluare daca un generator iese din limitele de Q','rerun if a generator leaves its Q limits')}
  [U, th, itNR, ok] = newtonRaphson(Y, U, th, Psp, QspNR, tipNR, tol, itMax, true);
  [~, Qc] = puteri(Y, U, th);
  Qg = Qc*Sb + noduri(:,7);                            % ${T('puterea reactiva a generatoarelor','generator reactive power')} [Mvar]
  viol = find(tipNR==2 & (Qg < noduri(:,9) | Qg > noduri(:,10)));
  if isempty(viol), break; end
  for v = viol'
    lim = min(max(Qg(v), noduri(v,9)), noduri(v,10));
    fprintf('${T('Nodul','Node')} %d (%s): Q = %.2f Mvar ${T('in afara limitelor, devine PQ cu Q = ','outside its limits, becomes PQ with Q = ')}%.2f Mvar\\n', v, numeNoduri{v}, Qg(v), lim);
    tipNR(v) = 1;  QspNR(v) = (lim - noduri(v,7))/Sb;
  end
end
fprintf('\\nNewton-Raphson: %s ${T('in','in')} %d ${T('iteratii','iterations')}\\n', ${T("conditie(ok,'a convers','NU a convers')","conditie(ok,'converged','did NOT converge')")}, itNR-1);

%% 6. ${T('Metoda decuplata rapida (pentru comparatie)','Fast decoupled method (for comparison)')}
Bp  = -imag(construiesteY(noduri, linii, trafo, Sb, true));   % B'  ${T('(fara R, fara admitante transversale, fara ploturi)','(no R, no shunt admittances, no taps)')}
Bpp = -imag(Y);                                               % B''
U2 = ones(n,1); th2 = zeros(n,1); U2(ctrl) = noduri(ctrl,8);
[U2, th2, itMDR, ok2] = decuplataRapida(Y, Bp, Bpp, U2, th2, Psp, QspNR, tipNR, tol, 200);
fprintf('${T('Metoda decuplata rapida','Fast decoupled method')}: %s ${T('in','in')} %d ${T('iteratii','iterations')}, ${T('diferenta maxima fata de NR','max difference from NR')}: %.2e ${T('u.r.','p.u.')}\\n\\n', ${T("conditie(ok2,'a convers','NU a convers')","conditie(ok2,'converged','did NOT converge')")}, itMDR, max(abs(U2-U)));

%% 7. ${T('Rezultate','Results')}
[P, Q] = puteri(Y, U, th);
Ukv = U .* noduri(:,3);
fprintf('%-4s %-32s %-3s %9s %8s %8s %10s %8s\\n','nr','${T('nod','node')}','${T('tip','type')}','U [kV]','U [${T('u.r.','p.u.')}]','th [grd]','U_site[kV]','${T('dif','diff')} [%]');
tn = {'PQ','PU','EC'};
for i = 1:n
  d = 100*(Ukv(i) - noduri(i,11)) / noduri(i,3);
  fprintf('%-4d %-32s %-3s %9.3f %8.4f %8.3f %10.3f %8.2f\\n', i, numeNoduri{i}, tn{tipNR(i)}, Ukv(i), U(i), th(i)*180/pi, noduri(i,11), d);
end
fprintf('\\n${T('Nodul de echilibru','Slack node')}: P = %.3f MW, Q = %.3f Mvar\\n', P(tip==3)*Sb + noduri(tip==3,6), Q(tip==3)*Sb + noduri(tip==3,7));

% ${T('Circulatia puterilor si pierderile','Power flows and losses')}
fprintf('\\n%-62s %5s %5s %9s %9s %10s\\n','${T('latura','branch')}','${T('de la','from')}','${T('la','to')}','P [MW]','Q [Mvar]','${T('Incarcare','Loading')}');
Vc = U .* exp(1j*th);
pierderi = 0;
for m = 1:numel(lat)
  b = lat(m); i = b.i; k = b.k;
  Iik = b.Yff*Vc(i) + b.Yft*Vc(k);   Iki = b.Ytf*Vc(i) + b.Ytt*Vc(k);
  Sik = Vc(i)*conj(Iik)*Sb;          Ski = Vc(k)*conj(Iki)*Sb;
  pierderi = pierderi + real(Sik + Ski);
  incarcare = NaN;
  if b.Imax > 0, incarcare = 100 * abs(Iik) * Sb/(sqrt(3)*noduri(i,3)) * 1000 / b.Imax; end
  if b.Sn > 0,   incarcare = 100 * max(abs(Sik),abs(Ski)) / b.Sn; end
  semn = ''; if incarcare > 100, semn = '  ! ${T('SUPRAINCARCAT','OVERLOADED')}'; end
  fprintf('%-62s %5d %5d %9.3f %9.3f %8.1f %%%s\\n', b.nume, i, k, real(Sik), imag(Sik), incarcare, semn);
end
fprintf('\\n${T('Pierderi totale','Total losses')}: %.3f MW   (${T('site','website')}: ${nf(lossSite,3)} MW)\\n', pierderi);

%% ===================== ${T('Functii locale','Local functions')} =====================
function [Y, lat] = construiesteY(noduri, linii, trafo, Sb, doarX, numeL, numeT)
% ${T('Construieste matricea admitantelor nodale in u.r.','Builds the nodal admittance matrix in p.u.')}
% doarX = true -> ${T("matricea pentru B' (doar reactante, fara laturi transversale si ploturi)","matrix for B' (reactances only, no shunts, no taps)")}
  n = size(noduri,1);  Un = noduri(:,3);  Y = zeros(n);
  if nargin < 6, numeL = {}; numeT = {}; end
  lat = struct('i',{},'k',{},'Yff',{},'Yft',{},'Ytf',{},'Ytt',{},'Imax',{},'Sn',{},'nume',{});
  for m = 1:size(linii,1)
    i = linii(m,1); k = linii(m,2); L = linii(m,3);
    Z  = (linii(m,4) + 1j*linii(m,5)) * L;      % ${T('impedanta longitudinala','series impedance')} [ohm]
    Bt = linii(m,6) * 1e-6 * L;                  % ${T('susceptanta totala','total susceptance')} [S]
    Zb = Un(i)^2 / Sb;                           % ${T('impedanta de baza','base impedance')} [ohm]
    if doarX, Z = 1j*imag(Z); Bt = 0; end
    y = Zb / Z;  ysh = 1j*Bt*Zb/2;               % y_ik ${T('si','and')} y_ik0 = Y/2 [${T('u.r.','p.u.')}]
    Yff = y + ysh; Ytt = y + ysh; Yft = -y; Ytf = -y;
    Y(i,i) = Y(i,i) + Yff;  Y(k,k) = Y(k,k) + Ytt;
    Y(i,k) = Y(i,k) + Yft;  Y(k,i) = Y(k,i) + Ytf;
    lat(end+1) = struct('i',i,'k',k,'Yff',Yff,'Yft',Yft,'Ytf',Ytf,'Ytt',Ytt,'Imax',linii(m,7),'Sn',0,'nume',eticheta(numeL, m, sprintf('${T('Linia','Line')} %d-%d',i,k))); %#ok<AGROW>
  end
  for m = 1:size(trafo,1)
    i = trafo(m,1); k = trafo(m,2); Sn = trafo(m,3); U1 = trafo(m,4);
    usc = trafo(m,6); dPsc = trafo(m,7)/1000; dP0 = trafo(m,8)/1000; i0 = trafo(m,9);
    RT = dPsc * U1^2 / Sn^2;                     % [ohm], ${T('raportat la IT','referred to HV')}
    ZT = (usc/100) * U1^2 / Sn;                  % [ohm]
    XT = sqrt(ZT^2 - RT^2);                      % [ohm]
    GT = dP0 / U1^2;                             % [S]
    YT = (i0/100) * Sn / U1^2;                   % [S]
    BT = sqrt(max(YT^2 - GT^2, 0));              % [S]
    Zb = U1^2 / Sb;
    t  = 1 / (1 + trafo(m,11)*trafo(m,10)/100);  % ${T('raportul in u.r. (plotul ridica tensiunea pe JT)','ratio in p.u. (the tap raises the LV voltage)')}
    if doarX, RT = 0; GT = 0; BT = 0; t = 1; end
    y = Zb / (RT + 1j*XT);  ysh = (GT - 1j*BT) * Zb;
    Yff = y/t^2 + ysh; Yft = -y/t; Ytf = -y/t; Ytt = y;
    Y(i,i) = Y(i,i) + Yff;  Y(k,k) = Y(k,k) + Ytt;
    Y(i,k) = Y(i,k) + Yft;  Y(k,i) = Y(k,i) + Ytf;
    lat(end+1) = struct('i',i,'k',k,'Yff',Yff,'Yft',Yft,'Ytf',Ytf,'Ytt',Ytt,'Imax',0,'Sn',Sn,'nume',eticheta(numeT, m, sprintf('Trafo %d-%d',i,k))); %#ok<AGROW>
  end
end

function [P, Q] = puteri(Y, U, th)
% ${T('Puterile injectate in noduri','Power injected at the nodes')}: P_i = U_i * sum U_k (G_ik cos th_ik + B_ik sin th_ik)
  V = U .* exp(1j*th);
  S = V .* conj(Y*V);
  P = real(S);  Q = imag(S);
end

function [U, th, it, ok] = newtonRaphson(Y, U, th, Psp, Qsp, tip, tol, itMax, afis)
  pv = find(tip ~= 3);   % ${T('noduri cu P impus (PQ si PU)','nodes with given P (PQ and PV)')}
  pq = find(tip == 1);   % ${T('noduri cu Q impus (PQ)','nodes with given Q (PQ)')}
  ok = false;
  if afis
    fprintf('${T('Iteratiile Newton-Raphson (tensiunile in u.r., pe noduri)','Newton-Raphson iterations (voltages in p.u., by node)')}:\\n%4s %11s %11s   ', 'it', 'max|dP|', 'max|dQ|');
    fprintf('  U%-5d', 1:numel(U)); fprintf('\\n');
  end
  for it = 1:itMax
    [P, Q] = puteri(Y, U, th);
    dP = Psp(pv) - P(pv);  dQ = Qsp(pq) - Q(pq);
    if afis
      fprintf('%4d %11.3e %11.3e   ', it-1, max([abs(dP); 0]), max([abs(dQ); 0])); fprintf('%8.4f', U); fprintf('\\n');
    end
    if max(abs([dP; dQ])) < tol, ok = true; break; end
    % ${T('Jacobianul','Jacobian')} [H N; M L]
    V = U .* exp(1j*th);  I = Y*V;
    dS_dth = 1j * diag(V) * conj(diag(I) - Y*diag(V));
    dS_dU  = diag(V) * conj(Y*diag(exp(1j*th))) + conj(diag(I)) * diag(exp(1j*th));
    J = [real(dS_dth(pv,pv)) real(dS_dU(pv,pq));
         imag(dS_dth(pq,pv)) imag(dS_dU(pq,pq))];
    dx = J \\ [dP; dQ];
    th(pv) = th(pv) + dx(1:numel(pv));
    U(pq)  = U(pq)  + dx(numel(pv)+1:end);
  end
end

function [U, th, it, ok] = decuplataRapida(Y, Bp, Bpp, U, th, Psp, Qsp, tip, tol, itMax)
  pv = find(tip ~= 3);  pq = find(tip == 1);
  B1 = Bp(pv,pv);  B2 = Bpp(pq,pq);   % ${T('matrice constante, calculate o singura data','constant matrices, calculated only once')}
  ok = false;
  for it = 1:itMax
    [P, ~] = puteri(Y, U, th);
    dP = Psp(pv) - P(pv);
    th(pv) = th(pv) + B1 \\ (dP ./ U(pv));
    [P, Q] = puteri(Y, U, th);
    dQ = Qsp(pq) - Q(pq);
    U(pq) = U(pq) + B2 \\ (dQ ./ U(pq));
    if max(abs([Psp(pv)-P(pv); dQ])) < tol, ok = true; break; end
  end
end

function s = eticheta(nume, m, implicit)
  if numel(nume) >= m, s = nume{m}; else, s = implicit; end
end

function s = conditie(c, a, b)
  if c, s = a; else, s = b; end
end
`;
 if(MLANG==='en')for(const [x,y] of [['numeNoduri','nodeNames'],['noduri','nodeData'],['linii','lineData'],['trafo','trafoData'],['pierderi','losses'],['incarcare','loading'],['construiesteY','buildY'],['puteri','powers'],['newtonRaphson','newtonRaphson'],['numeLinii','lineNames'],['numeTrafo','trafoNames'],['numeL','namesL'],['numeT','namesT'],['eticheta','label'],['afis','show'],['semn','flag'],['implicit','fallback'],['nume','names'],['decuplataRapida','fastDecoupled'],['conditie','pick'],['runda','pass'],['lat','br'],['tipNR','ntypeNR'],['tip','ntype'],['viol','viol'],['doarX','onlyX']])out=out.replace(new RegExp('\\b'+x+'\\b','g'),y);
 return out;
}
let mcode='';
function exportMatlab(){
 if(!net.nodes.some(n=>n.type==='src')){toast(T('Adaugă întâi o sursă și construiește rețeaua.','First add a source and build your network.'));return}
 if(!st.started){toast(T('Pornește întâi simularea, ca să vezi că rețeaua merge. Apoi o poți exporta în MATLAB.','Start the simulation first, to check that the network works. Then you can export it to MATLAB.'));return}
 const R=st.R||compute();if(!R.root||!R.n[R.root].on){toast(T('Rețeaua nu e alimentată din sursă. Verifică legăturile și întrerupătoarele.','The network is not supplied from the source. Check the connections and the breakers.'));return}
 mcode=matlabCode();
 $('#mout').textContent=mcode;$('#mmsg').textContent='';$('#mdl').hidden=false;$('#mdlg').hidden=false;
}
$('#emat')?.addEventListener('click',exportMatlab);
$('#mcl')?.addEventListener('click',()=>{$('#mdlg').hidden=true});
$('#mdlg')?.addEventListener('click',e=>{if(e.target.id==='mdlg')$('#mdlg').hidden=true});
$('#mcopy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(mcode);$('#mmsg').textContent=T('Codul a fost copiat. Lipește-l într-un fișier nou în MATLAB și salvează-l, de exemplu ca retea_scadabc.m.','The code has been copied. Paste it into a new file in MATLAB and save it, for example as network_scadabc.m.')}catch(e){$('#mmsg').textContent=T('Nu s-a putut copia automat. Selectează codul de mai jos și copiază-l.','It could not be copied automatically. Select the code below and copy it.')}});
$('#mdl')?.addEventListener('click',async()=>{const fn=T('retea_scadabc.m','network_scadabc.m'),blob=new Blob([mcode],{type:'text/plain'});
 if(dl){try{await dl.save({filename:fn,data:blob});$('#mmsg').textContent=T('Fișierul a fost salvat.','The file has been saved.')}catch(e){$('#mmsg').textContent=T('Salvarea a fost anulată sau refuzată. Folosește „Copiază codul”.','Saving was cancelled or refused. Use “Copy code”.')}return}
 try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;document.body.appendChild(a);a.click();a.remove();$('#mmsg').textContent=T('Dacă descărcarea nu pornește, folosește „Copiază codul”.','If the download does not start, use “Copy code”.')}catch(e){$('#mmsg').textContent=T('Descărcarea nu e permisă aici. Folosește „Copiază codul”.','Downloading is not allowed here. Use “Copy code”.')}});

$('#imgcl').addEventListener('click',()=>{$('#imgdlg').hidden=true});
$('#imgdlg').addEventListener('click',e=>{if(e.target.id==='imgdlg')$('#imgdlg').hidden=true});
$('#imgdl').addEventListener('click',async()=>{if(!dl||!window.__imgBlob)return;try{await dl.save({filename:'retea-scadabc.png',data:window.__imgBlob});$('#imgmsg').textContent='Imaginea a fost salvată.'}catch(e){$('#imgmsg').textContent='Salvarea a fost anulată sau refuzată. Poți salva ținând apăsat pe imagine.'}});

/* ---------- routing & loop ---------- */
function prefill(){st.soc={};st.bp={};st.t=0;st.hist=[];st.logs=[];st.last={};st.tm={};step(0);st.logs=[];log('Ziua 1, ora 00:00. Apasă „Pornește simularea”.')}
function route(){
 const hs=location.hash,v=hs==='#proiect'?'p':hs==='#demo'?'d':hs==='#teorie'?'t':hs==='#statie'?'s':hs==='#despre'?'a':'h';
 document.body.classList.toggle('ed',v==='p');document.body.classList.toggle('vd',v==='d');
 $('#v-home').hidden=v!=='h';$('#v-demo').hidden=v!=='d';$('#v-proj').hidden=v!=='p';$('#v-teo').hidden=v!=='t';$('#v-st').hidden=v!=='s';$('#v-ab').hidden=v!=='a';
 $$('nav.tabs a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')===({h:'#acasa',d:'#demo',p:'#proiect',t:'#teorie',s:'#statie'})[v]));
 if(v==='p'){if(!fitted){fit();fitted=true}upd();charts()}
 if(hs&&hs!=='#acasa'||v!=='h')scrollTo(0,0);
}
prefill();applyView();draw();panel();renderFaults();
addEventListener('hashchange',route);
$('#v-teo .toc').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)document.getElementById(b.dataset.go)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});route();
const ro=new ResizeObserver(()=>{if(!$('#v-proj').hidden)charts()});$$('#v-proj canvas').forEach(c=>ro.observe(c));
setInterval(()=>{if($('#v-proj').hidden||!st.run)return;step(st.speed*0.1);upd();charts()},100);
setInterval(()=>{if(!$('#v-proj').hidden)save()},5000);
addEventListener('pagehide',save);
})();
