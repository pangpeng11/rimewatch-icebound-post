// High-DPI 2D canvas renderer: Cover HUD + 3D-projected guidance tags, zero-overlap flown
// 6-pack gauges, riveted cold-aluminum Cockpit panel w/ guarded DE-ICE switch, annunciators,
// mechanical levers, nav/com stack, gloved yoke, perimeter frost & vertical layer strip.
import { SORTIE_CATALOG_STATS } from './sortie-generator.js';

export function drawFlightHudAndCockpit(c, w, h, vm) {
  _c = c; c.clearRect(0, 0, w, h);
  const { state: st, sortie, atmo, dilemma, cameraMode: cam, showCoverBanner: cov, toast, mouseSteer, paused, projectedAnchors, xwind } = vm;
  if (!st || !sortie) return;
  if (cam === 'cockpit') { drawWindshieldFrost(w, h, st.windshieldFrost, st.iceLoad); drawCockpitPanel(c, w, h, st, sortie, atmo, xwind); }
  if (cov) { drawProjectedAnchors(w, h, projectedAnchors); drawCoverTopAndTicker(w, h, sortie, st, atmo); }
  else if (cam === 'cockpit') drawCockpitTopBanner(w, st, sortie, xwind);
  else { drawPrimaryTelemetryHeader(w, st, sortie, atmo, false); drawJobCornerCard(st, sortie); }
  if (cam !== 'cockpit') {
    drawTemperatureLayerStrip(w, st, sortie, cov ? 148 : 118, cov ? 268 : 272);
    if (dilemma?.active) drawIcingDilemmaCard(w, dilemma, st, cov);
    drawChaseInstrumentStrip(w, h, st, sortie, dilemma, cov);
  }
  if (!cov) {
    rec(0,h-24,w,24,'rgba(7,14,24,.88)');
    T(`[W/S] THR  [ARROWS/AD] FLY  [Q/E] RUDDER  [B/SPACE] DE-ICE  [1/2/3] ESCAPE  [F] FLAPS  [G] GEAR  [X] BRAKE  [L] LIGHTS  [C] CAM:${cam.toUpperCase()}  [V] MOUSE:${mouseSteer?'ON':'OFF'}  [H] HELP`,w/2,h-8,11,'#b9d4e8',C,1,700);
  }
  if (st.warnings?.length && !cov && cam !== 'cockpit') st.warnings.slice(0,2).forEach((t,i)=>{const pw=max(210,t.length*9.5+24);pill((w-pw)/2,122+i*29,pw,24,6,t.includes('STALL')||t.includes('HEAVY')?'rgba(201,36,30,.92)':'rgba(184,108,18,.9)',0,t,12.5,W);});
  if (toast) { const tw=min(540,toast.length*9.5+34); pill((w-tw)/2,128,tw,32,8,'rgba(12,30,48,.94)','#6be5ff',toast,13,W,2,0,800); }
  if (paused) rec(0,0,w,h,'rgba(7,14,24,.52)');
}

export function drawSixPackDials(c, x0, y, r, step, st, sortie) {
  _c = c;
  const shell = (cx) => {
    cir(cx,y,r,'#0f161f','#62788f',max(2.5,r*.08)); cir(cx,y,r*.9,'#15202d');
    for (const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) cir(cx+sx*r*.84,y+sy*r*.84,max(1.6,r*.045),'#a89268');
    for (let k=0;k<12;k++){const a=(k/12)*TAU;ln(cx+cos(a)*r*.78,y+sin(a)*r*.78,cx+cos(a)*r*.88,y+sin(a)*r*.88,'rgba(215,232,248,.48)',max(1,r*.03));}
  };
  const badge=(cx,t)=>pill(cx-r*.39,y-r*.56,r*.78,r*.34,3,'rgba(8,16,24,.94)','#384e66',t,max(8,rnd(r*.21)),AMB,1,0);
  const drum=(cx,v,col=W)=>pill(cx-r*.54,y+r*.28,r*1.08,r*.42,4,'#081018','#455c73',v,max(9,rnd(r*.28)),col,1.2);
  const ndl=(cx,len,ang,col=W,lw=2.4)=>{c.save();c.translate(cx,y);c.rotate(ang);c.lineCap='round';ln(0,len*.16,0,-len,col,lw);cir(0,0,max(3,lw*1.25),'#c8d6e4');c.restore();};
  const arc=(cx,a0,a1,col,lw)=>{c.beginPath();c.strokeStyle=col;c.lineWidth=lw;c.arc(cx,y,r*.74,a0,a1);c.stroke();};

  let cx=x0; shell(cx);
  const mKt=(kt)=>((cl(kt,20,160)-20)/140)*PI*1.6-PI*.8, aw=max(4,r*.13);
  arc(cx,mKt(20)-PI/2,mKt(st.stallSpeedKt)-PI/2,RED,aw); arc(cx,mKt(st.stallSpeedKt)-PI/2,mKt(st.stallSpeedKt+12)-PI/2,'#ffae34',aw); arc(cx,mKt(st.stallSpeedKt+12)-PI/2,mKt(145)-PI/2,'#2ed988',aw);
  c.save();c.translate(cx,y);c.rotate(mKt(st.stallSpeedKt));tri(0,-r*.62,-4.5,-r*.92,4.5,-r*.92,RED);c.restore();
  ndl(cx,r*.72,mKt(st.airspeedKt),W,max(2.2,r*.06)); badge(cx,'IAS'); drum(cx,`${rnd(st.airspeedKt)}`,st.stallMarginKt<10?'#ff6459':W);

  cx+=step; shell(cx); c.save(); c.beginPath(); c.arc(cx,y,r*.86,0,TAU); c.clip(); c.translate(cx,y); c.rotate(-st.rollRad);
  const py=cl(st.pitchRad*r*1.45,-r*.6,r*.6); rec(-r*1.5,-r*1.5,r*3,r*1.5+py,'#21679e'); rec(-r*1.5,py,r*3,r*1.5,'#523b2a');
  ln(-r,py,r,py,W,2); for (const o of [-r*.25,r*.25]) ln(-r*.24,py+o,r*.24,py+o,'rgba(255,255,255,.55)',1.2); c.restore();
  const rw=max(2.5,r*.08); ln(cx-r*.48,y,cx-r*.14,y,'#ff9838',rw); ln(cx+r*.14,y,cx+r*.48,y,'#ff9838',rw); cir(cx,y,max(2.2,r*.06),'#ff9838');

  cx+=step; shell(cx); ndl(cx,r*.5,((st.altFt%1e4)/1e4)*TAU,'#ffb85c',max(2.6,r*.075)); ndl(cx,r*.76,((st.altFt%1e3)/1e3)*TAU,W,max(2,r*.05)); badge(cx,'ALT'); drum(cx,`${rnd(st.altFt)}`,'#7ae8ff');
  cx+=step; shell(cx); const v=cl(st.vsiFpm,-2e3,2e3); ndl(cx,r*.72,-PI/2+(v/2e3)*PI*.78,v<-650?'#ff6459':GRN,max(2.2,r*.06)); badge(cx,'VSI'); drum(cx,`${st.vsiFpm>=0?'+':''}${rnd(st.vsiFpm/10)*10}`,'#d7ecf7');

  cx+=step; shell(cx); const brg=((Math.atan2(sortie.destStrip.x-st.x,-(sortie.destStrip.z-st.z))*180)/PI+360)%360;
  c.save();c.translate(cx,y);c.rotate(((brg-st.headingDeg)*PI)/180);tri(0,-r*.9,-4.5,-r*.68,4.5,-r*.68,ICE);c.restore();
  tri(cx,y-r*.72,cx-4.5,y-r*.92,cx+4.5,y-r*.92,'#ff9838'); badge(cx,'HDG'); drum(cx,`${pad(rnd(st.headingDeg)%360,3)}°`,GLD);

  cx+=step; shell(cx); const ice=cl(st.iceLoad,0,1), fl=cl(st.fuelKg/max(1,st.startFuelKg),0,1);
  arc(cx,PI*.75,PI*(.75+ice*.52),ice>.5?'#ff5247':ICE,aw); arc(cx,PI*.25-fl*PI*.52,PI*.25,fl<.25?'#ff5247':'#ffbe4f',aw);
  badge(cx,'ICE'); T(`${rnd(ice*100)}%`,cx,y+r*.1,max(10,rnd(r*.28)),ice>.5?'#ff7c73':'#7ae8ff',C); drum(cx,`${rnd(st.fuelKg)}K`,'#ffcf6e');
}

export function drawCockpitPanel(c, w, h, st, sortie, atmo, xw) {
  _c = c;
  const dt=rnd(h*.545), side=xw?.fromSide||'R', cDir=xw?.crabDir||'R', xKt=xw?.xwindKt??14, cDeg=xw?.crabDeg??11;
  rec(0,40,w,12,'#18222d'); rec(w*.62-3,40,6,dt-40,'#18222d'); poly([[0,40],[34,40],[16,dt],[0,dt]],'#18222d'); poly([[w,40],[w-34,40],[w-16,dt],[w,dt]],'#18222d');

  const pg=c.createLinearGradient(0,dt,0,h); pg.addColorStop(0,'#364454'); pg.addColorStop(.06,'#24303d'); pg.addColorStop(.55,'#19222d'); pg.addColorStop(1,'#10161e');
  c.fillStyle=pg; c.beginPath(); c.moveTo(0,dt+10); c.quadraticCurveTo(w/2,dt-16,w,dt+10); c.lineTo(w,h); c.lineTo(0,h); c.closePath(); c.fill();
  c.strokeStyle='#5e758c'; c.lineWidth=3; c.stroke(); for (let rx=28;rx<w-20;rx+=56) cir(rx,dt+16,2,'#6c8094');
  pill(w/2-168,dt+2,336,20,4,'#2b2419','#c9a45c',`LN-RMW · ${sortie.airframe.name.toUpperCase()} · MTOW ${sortie.airframe.maxGrossKg}KG · BOOT ${rnd(st.bootHealthPct)}%`,10.5,'#f2d38a',1.4);

  const lx=16, ly=dt+26, lw=164, lh=h-dt-56, mgn=rnd(st.stallMarginKt);
  box(lx,ly,lw,lh,10,'#111a24','#ff6454',2); T('STALL MARGIN',lx+lw/2,ly+20,12,AMB,C,0); T(`${mgn>=0?'+':''}${mgn} KT`,lx+lw/2,ly+52,30,mgn<10?'#ff594f':GRN,C);
  const bx=lx+16, by=ly+66, bw=26, bh=132, vsF=cl((st.stallSpeedKt-30)/90,.1,.85), iasF=cl((st.airspeedKt-30)/90,.1,.96);
  rec(bx,by,bw,bh,'#09121c'); rec(bx,by+bh*(1-vsF),bw,bh*vsF,RED); rec(bx,by+bh*(1-iasF),bw,max(3,bh*(iasF-vsF)),'#2ed988'); c.strokeStyle='#6c8ba6'; c.lineWidth=1.2; c.strokeRect(bx,by,bw,bh);
  const pyI=by+bh*(1-iasF); tri(bx+bw+2,pyI,bx+bw+11,pyI-5,bx+bw+11,pyI+5,W);
  [[`IAS ${rnd(st.airspeedKt)}`,22,14,W],[`Vs ${rnd(st.stallSpeedKt)}`,44,14,'#ff786e'],[`SINK ${rnd(st.vsiFpm)}`,72,11.5,GLD],['LIM -500',88,10.5,'#9ab9d1'],[`STRIP ${sortie.destStrip.lengthM}M`,112,11,'#7ae8ff'],['ICE +65M',128,10.5,'#ff948a']].forEach(([s,dy,sz,col])=>T(s,bx+42,by+dy,sz,col));
  box(lx+10,ly+lh-58,lw-20,48,6,'rgba(235,108,36,.22)','#ffae34',1.4);
  T(st.asymRollTrimDeg>0?`HOLD ${st.asymRollTrimDeg}° RIGHT`:`CRAB ${cDeg}° ${cDir}`,lx+lw/2,ly+lh-38,12.5,GLD,C); T(st.asymRollTrimDeg>0?'WORN BOOT ASYM ICE':`XWIND ${xKt}KT ${side}`,lx+lw/2,ly+lh-19,10,'#cfe6f7',C,0,800);

  const px=190, pw=w-468, py=dt+26, ph=h-dt-56, lw2=(pw-59)/6; box(px,py,pw,ph,10,'#1c2633','#5a728a',2);
  [[`ICE ${rnd(st.iceLoad*100)}%`,st.iceLoad>.25,ICE,'#072230'],[`STALL +${mgn}`,mgn<10,'#ff473d',W],['BUFFET',st.buffet>.2,'#ffae34','#140c02'],[`XWIND ${xKt}${side}`,xKt>=8,'#ffae34','#140c02'],[`BOOT ${rnd(st.bootHealthPct)}%`,st.bootHealthPct<80,'#ff7842',W],['PAPI · LIT',Boolean(st.landingLights),'#38e89e','#052116']].forEach(([l,lit,bg,fg],i)=>pill(px+12+i*(lw2+7),py+10,lw2,26,5,lit?bg:'#0f1722',lit?W:'#35485c',l,11.5,lit?fg:'#4c6278',lit?1.6:1));

  const gs=(pw-16)/6, r=min(54,flr(gs*.43)); drawSixPackDials(c,px+8+gs/2,py+102,r,gs,st,sortie);
  const subY=py+166, subH=ph-190, qW=204, rX=px+226, rW=328, tX=rX+rW+10, tW=px+pw-tX-12;
  box(px+12,subY,qW,subH,8,'#101822','#445a70',1.4); T('POWER · FLAP · TRIM',px+12+qW/2,subY+15,10,'#9ec4df',C);
  [['THR',`${rnd(st.throttle*100)}%`,st.throttle,'#ff5947'],['FLP',`${st.flaps*15}°`,st.flaps/2,ICE],['TRM',`${st.asymRollTrimDeg||4}°R`,.72,AMB]].forEach(([nm,val,f0,col],i)=>{
    const lx2=px+44+i*64, sy0=subY+22, sh0=subH-46; rec(lx2-5,sy0,10,sh0,'#070c12'); c.strokeStyle='#3c5064'; c.strokeRect(lx2-5,sy0,10,sh0);
    box(lx2-15,sy0+(1-cl(f0,0,1))*(sh0-13)-1,30,14,4,col,W,1.3); T(nm,lx2,subY+subH-15,9.5,'#9cb9d0',C); T(val,lx2,subY+subH-4,10,W,C);
  });

  box(rX,subY,rW,subH,8,'#0c131c','#445a70',1.4); T('NORDFJORD NAV/COM · APPROACH',rX+12,subY+15,10,AMB);
  const distNm=Math.hypot(sortie.destStrip.x-st.x,sortie.destStrip.z-st.z)/1852;
  [['NAV1',`114.20 ${sortie.destStrip.code}`,`DIST ${distNm.toFixed(2)} NM`,'#5ef2b2'],['RWY',`${pad(rnd(sortie.destStrip.headingDeg/10),2)} · ${sortie.destStrip.lengthM}M ${sortie.destStrip.surface.toUpperCase()}`,'PAPI 2R/2W','#7ae8ff'],['WIND',`${atmo.windDirDeg}° / ${rnd(atmo.windKt)} KT`,`CRAB ${cDeg}° ${cDir}`,GLD],['FUEL',`${rnd(st.fuelKg)} KG REM`,`OAT ${atmo.tempC.toFixed(1)}°C`,'#ff9c6e']].forEach(([k,v1,v2,col],i)=>{
    const ry=subY+22+i*22; rec(rX+10,ry,rW-20,18,'#070d14'); T(k,rX+15,ry+13,10,'#82a5c2'); T(v1,rX+56,ry+13,11,col); T(v2,rX+rW-15,ry+13,10.5,'#d6e9f8','right');
  });

  box(tX,subY,tW,subH,8,'#101822','#445a70',1.4); T('ICE SYSTEMS',tX+tW/2,subY+15,10,'#9ec4df',C);
  [['PITOT HT',1],['W/S HEAT',1],['PROP ICE',1],['LAND LT',Boolean(st.landingLights)]].forEach(([lbl,on],i)=>{
    const ry=subY+22+i*22; T(lbl,tX+10,ry+13,10,'#c8dff0','left',1,800); pill(tX+tW-52,ry+1,42,16,4,on?'#1d6b56':'#2a2224',on?GRN:'#7a5252',on?'ON':'OFF',10,on?'#eafff6':'#c98989',1.2);
  });

  c.save(); c.translate(px+pw/2,h-10+st.controlElevator*5); c.rotate(st.controlAileron*.22);
  c.strokeStyle='#0c1118'; c.lineWidth=14; c.lineCap='round'; c.beginPath(); c.moveTo(-124,-18); c.quadraticCurveTo(-114,4,0,4); c.quadraticCurveTo(114,4,124,-18); c.stroke();
  c.strokeStyle='#3f5366'; c.lineWidth=4; c.stroke(); box(-20,-4,40,14,4,'#1a232e','#6f879e'); for (const gx of [-134,112]) box(gx,-24,22,24,7,'#5c3720','#2d190c',2); c.restore();

  const rx=w-266, ry=dt+26, rw=250, rh=h-dt-56, act=st.bootActiveTimer>0, swX=rx+10, swW=148, scx=swX+swW/2;
  box(rx,ry,rw,rh,10,'#111a24',act?'#6ef2ff':'#ff6454',2.4); box(swX,ry+10,swW,24,5,'#f2b632','#12161c',1.6);
  c.save(); c.beginPath(); c.rect(swX+2,ry+12,swW-4,20); c.clip(); for (let s=-20;s<swW+20;s+=18) poly([[swX+s,ry+10],[swX+s+9,ry+10],[swX+s+1,ry+34],[swX+s-8,ry+34]],'#12161c'); c.restore();
  pill(swX+24,ry+14,swW-48,16,3,'rgba(12,18,26,.92)',0,'GUARD OPEN',10,GLD);
  box(swX,ry+40,swW,134,8,act?'#135c7d':'#3a1a1d',act?'#7ef2ff':'#ff6154',2.2); cir(scx,ry+66,14,act?'#7ef2ff':'#ff4d42',W,2.2);
  T('DE-ICE BOOT',scx,ry+98,15,W,C,0); T(act?`INFLATING ${st.bootActiveTimer.toFixed(1)}s`:'PRESS [B]',scx,ry+116,11.5,'#ffe082',C);
  box(swX+10,ry+126,swW-20,38,6,act?'#46d8ff':'#ef5a24'); T(`CYCLES ${st.deiceCyclesLeft}/${st.deiceCyclesMax}`,scx,ry+144,13.5,'#08131f',C); T(`RIME ${rnd(st.iceLoad*100)}%`,scx,ry+159,11,'#08131f',C);
  box(swX,ry+182,swW,rh-194,7,'#192431','#ffae34',1.4); T(`BOOT WEAR ${rnd(st.bootHealthPct)}%`,scx,ry+204,12,AMB,C); T(st.bootHealthPct<80?'PATCHED · ASYM SHED':'BOOTS SOUND',scx,ry+224,10,'#d4e7f7',C,0,800); T(`FLUID ${rnd(st.deiceFluidL)} L REM`,scx,ry+246,11,'#7ae8ff',C,1,800);
  drawTemperatureLayerStrip(rx+rw+6,st,sortie,ry+30,rh-52,74);
}

function drawCockpitTopBanner(w, st, sortie, xw) {
  rec(0,0,w,42,'rgba(8,16,28,.94)'); rec(0,40,w,2,st.stallMarginKt<10?'#ff4d42':ICE);
  T(`SHORT FINAL · ${sortie.destStrip.name.toUpperCase()} RWY ${pad(rnd(sortie.destStrip.headingDeg/10),2)} · ${rnd(st.airspeedKt)} KT (Vs ${rnd(st.stallSpeedKt)}) · XWIND ${xw?.xwindKt??14} KT ${xw?.fromSide||'R'} · CRAB ${xw?.crabDeg??11}° ${xw?.crabDir||'R'}`,w/2,28,21.5,'#f4faff',C);
}

function drawCoverTopAndTicker(w, h, sortie, st, atmo) {
  const sg=_c.createLinearGradient(0,0,0,124); sg.addColorStop(0,'rgba(6,13,26,.88)'); sg.addColorStop(.75,'rgba(8,17,33,.56)'); sg.addColorStop(1,'rgba(8,17,33,0)');
  rec(0,0,w,124,sg); box(18,12,542,24,6,'rgba(9,19,34,.82)','rgba(94,224,255,.55)',1.2);
  T(`RIMEWATCH · SORTIE #${sortie.id} / 5,760 · ${sortie.job.name.toUpperCase()} · ${sortie.airframe.name.toUpperCase()}`,28,28.5,13,'#6ce8ff');
  _c.save(); _c.shadowColor='rgba(4,9,18,.95)'; _c.shadowBlur=10; _c.shadowOffsetY=2; T('THE ICE IS FLYING THE PLANE.',20,78,42,W,'left',0); _c.restore();
  T(`Wing ice raises stall speed (${rnd(st.stallSpeedKt)} KT) — descend to warm air, climb clear, or divert.`,22,102,16.5,'#ffc461','left',0,800);
  drawPrimaryTelemetryHeader(w,st,sortie,atmo,true); rec(0,h-32,w,32,'rgba(6,13,24,.96)'); rec(0,h-32,w,2,ICE);
  const s=SORTIE_CATALOG_STATS; T(`${s.totalSorties.toLocaleString('en-US')} SORTIES  ·  ${s.strips} FJORD STRIPS  ·  ${s.jobs} JOBS  ·  ${s.airframes} AIRCRAFT  ·  ${s.fronts} WEATHER FRONTS  ·  ${s.startStates} STARTS  ·  ${s.totalMedals.toLocaleString('en-US')} MEDALS`,w/2,h-10,15.5,'#edf7ff',C);
}

function drawPrimaryTelemetryHeader(w, st, sortie, atmo, cov) {
  const dng=!st.onGround&&st.stallMarginKt<11, bw=cov?464:490, bh=cov?84:76, x=cov?w-bw-18:(w-bw)/2, y=12, cw=bw/3;
  box(x,y,bw,bh,10,BG,dng?'#ff5247':'#56ccf2',2);
  [[`${rnd(st.airspeedKt)} KT`,`Vs ${rnd(st.stallSpeedKt)} · +${rnd(st.stallMarginKt)}`,dng?'#ff6459':'#f4f9ff',dng?'#ff8b82':'#7ae8ff'],[`${rnd(st.altFt).toLocaleString('en-US')} FT`,`${atmo.layer} ${atmo.tempC>=0?'+':''}${atmo.tempC.toFixed(1)}°C`,atmo.layer==='ICING'?'#7ae8ff':'#ffcb6b',atmo.layer==='ICING'?ICE:'#ffcb6b'],[`${pad(rnd(st.headingDeg)%360,3)}°`,`DEST ${sortie.destStrip.code} · ${rnd(st.fuelKg)}KG`,GLD,'#b7cee0']].forEach(([v,sub,c1,c2],i)=>{
    const cx=x+i*cw+cw/2; if (i) ln(x+i*cw,y+10,x+i*cw,y+bh-10,'rgba(130,178,215,.25)',1);
    T(v,cx,y+(cov?46:42),cov?33:30,c1,C); T(sub,cx,y+bh-11,cov?13:11.5,c2,C);
  });
  if (cov) {
    const m=rnd(st.stallMarginKt);
    pill(x,y+bh+6,232,26,6,m<10?'rgba(202,36,30,.95)':'rgba(190,110,18,.92)','#ffa69e',`STALL +${m}KT · G ${st.gLoad.toFixed(1)}/1.8`,13,W,1.4);
    pill(x+238,y+bh+6,226,26,6,'rgba(184,96,18,.94)',GLD,`HOLD ${st.asymRollTrimDeg||4}°R · BOOT ${rnd(st.bootHealthPct)}%`,13,W,1.4);
  }
}

function drawTemperatureLayerStrip(w, st, sortie, y, sh, sw = 78) {
  const f=sortie.front, x=w-sw-14, toY=(ft)=>y+sh-cl(ft/4e3,0,1)*sh, cx=x+sw/2;
  box(x-6,y-24,sw+12,sh+36,9,BG,BD); T('LAYERS',cx,y-8,11,'#9fd8f5',C,0); rec(x,y,sw,sh,'#112640');
  if (f.warmAloftMinFt<5e3) { const y0=toY(4e3), y1=toY(f.warmAloftMinFt); rec(x,y0,sw,y1-y0,'rgba(245,165,52,.48)'); T(`+${f.aloftTempC.toFixed(0)}°C TOP`,cx,(y0+y1)/2+4,10,'#ffe69e',C); }
  else T('CLEAR',cx,y+18,10,'#8db4d6',C,0,800);
  const yT=toY(f.icingTopFt), yB=toY(f.icingBaseFt); rec(x,yT,sw,yB-yT,'rgba(66,200,248,.48)');
  _c.save(); _c.beginPath(); _c.rect(x,yT,sw,yB-yT); _c.clip(); for (let d=-sh;d<sw+sh;d+=12) ln(x+d,yT,x+d-40,yB,'rgba(225,248,255,.32)',2); _c.restore();
  _c.strokeStyle='#6ce5ff'; _c.lineWidth=2; _c.strokeRect(x,yT,sw,yB-yT); T('ICING',cx,(yT+yB)/2-2,11,W,C,0); T(`${f.icingPeakTempC.toFixed(0)}°C`,cx,(yT+yB)/2+12,10.5,'#dcf8ff',C);
  if (f.surfaceTempC>=.4) { const yW=toY(f.warmLowMaxFt); rec(x,yW,sw,y+sh-yW,'rgba(52,216,148,.44)'); T(`+${f.surfaceTempC.toFixed(0)}°C WRM`,cx,(yW+y+sh)/2+4,10,'#c2ffe3',C); }
  else T(`${f.surfaceTempC.toFixed(0)}°C`,cx,y+sh-10,10,'#9cb8d4',C,1,800);
  const py=toY(st.altFt); tri(x-10,py-6,x+5,py,x-10,py+6,'#ff5c38'); ln(x,py,x+sw,py,W,2.2); T(`${rnd(st.altFt)} FT`,cx,y+sh+10,10,'#ffe38f',C);
}

function drawIcingDilemmaCard(w, dil, st, cov) {
  const cw=cov?298:320, rh=cov?58:56, ch=38+dil.options.length*(rh+6)+34, x=cov?18:w-cw-110, y=cov?120:108, sev=dil.severity==='SEVERE';
  box(x,y,cw,ch,10,BG,sev?'#ff4d42':ICE,2.2); box(x+2,y+2,cw-4,30,8,sev?'rgba(186,34,28,.9)':'rgba(18,88,128,.9)');
  T(`RIME ${dil.icePct}% · ESCAPE [1/2/3]`,x+10,y+21.5,13,W,'left',0); T(`${dil.urgencySec||8}s`,x+cw-12,y+21.5,13.5,'#ffe082','right');
  dil.options.forEach((o,i)=>{
    const ry=y+37+i*(rh+6), sel=dil.selectedKey===o.key, col=o.color||ICE;
    box(x+8,ry,cw-16,rh,7,sel?'rgba(28,54,48,.92)':'rgba(16,30,46,.9)',sel?col:BD,sel?2.2:1.2); pill(x+13,ry+11,24,24,5,col,0,String(o.key),15,'#09131e');
    T(o.title,x+43,ry+19,12.5,W,'left',0); T(o.metricPrimary,x+43,ry+36,11.5,col); T(o.metricSecondary,x+43,ry+51,10.5,o.caution?'#ff9f8c':'#c4daeb','left',0,800);
  });
  pill(x+8,y+ch-26,cw-16,20,5,'rgba(16,34,52,.92)','rgba(94,224,255,.35)',`FUEL ${rnd(st.fuelKg)}KG · BINGO ${dil.bingoFuelKg} (${dil.fuelOverBingoKg>=0?'+':''}${dil.fuelOverBingoKg})`,11,GLD,1);
}

function drawProjectedAnchors(w, h, anchors) {
  if (!anchors?.length) return;
  const placed=[];
  for (const a of anchors) {
    if (!a.visible) continue;
    let px=cl(a.sx,350,w-135), py=cl(a.sy,152,h-148), pw=a.label.length*8.2+20;
    if (a.kind==='opt' && a.key===1) py=min(py,432);
    for (const p of placed) if (abs(px-p.x)<(pw+p.w)*.52 && abs(py-p.y)<28) py+=py>h/2?28:-28;
    placed.push({x:px,y:py,w:pw}); pill(px-pw/2,py-12,pw,23,6,'rgba(8,16,28,.92)',a.color,a.label,12,a.color,1.8);
  }
}

function drawJobCornerCard(st, sortie) {
  const x=16, y=14, nm=Math.hypot(sortie.destStrip.x-st.x,sortie.destStrip.z-st.z)/1852, brg=((Math.atan2(sortie.destStrip.x-st.x,-(sortie.destStrip.z-st.z))*180)/PI+360)%360;
  box(x,y,274,112,10,BG,BD); T(`SORTIE #${sortie.id} · ${sortie.job.name.toUpperCase()}`,x+12,y+21,12,'#ff9c47');
  T(`${sortie.originStrip.code} → ${sortie.destStrip.name} (${sortie.destStrip.surface.toUpperCase()})`,x+12,y+39,12,'#eef6fc','left',0,700);
  T(`${sortie.job.short} · ${sortie.front.short}`,x+12,y+56,11,'#9ec7e3','left',0,700); T(`DEST ${nm.toFixed(1)} NM · BRG ${pad(rnd(brg),3)}°`,x+12,y+75,12,'#7ef2c8','left',1,800);
  T(st.bootActiveTimer>0?`BOOTS INFLATING (${st.bootActiveTimer.toFixed(1)}s)`:`BOOTS ${st.deiceCyclesLeft}/${st.deiceCyclesMax} · [B] SHED`,x+12,y+95,12,st.deiceCyclesLeft<=1?'#ff7066':'#6ce5ff','left',1,800);
}

function drawChaseInstrumentStrip(w, h, st, sortie, dil, cov) {
  const r=cov?42:36, gap=cov?96:84, tw=gap*6+18, sx=18, by=cov?h-88:h-80;
  box(sx-6,by-r-12,tw,r*2+24,12,BG,BD); drawSixPackDials(_c,sx+r+5,by,r,gap,st,sortie);
  const bx=sx+tw+4, bw=cov?268:224, act=st.bootActiveTimer>0;
  box(bx,by-r-12,bw,r*2+24,12,act?'rgba(14,76,108,.94)':BG,act?'#6ef2ff':'#ef6d35',2);
  T(act?'BOOT CYCLING · SHEDDING!':`DE-ICE [B] · ${st.deiceCyclesLeft}/${st.deiceCyclesMax}`,bx+12,by-25,13.5,act?'#7ef2ff':GLD,'left',0);
  rec(bx+12,by-14,bw-24,13,'#14263a'); rec(bx+12,by-14,(bw-24)*min(1,st.iceLoad),13,st.iceLoad>.5?'#ff5247':ICE); _c.strokeStyle='#9adcf5'; _c.lineWidth=1; _c.strokeRect(bx+12,by-14,bw-24,13);
  T(`RIME ${rnd(st.iceLoad*100)}% · THR ${rnd(st.throttle*100)}% · FLP ${st.flaps*15}°`,bx+12,by+16,12,'#eef6fc'); T(`BOOT ${rnd(st.bootHealthPct)}% WORN · -1 CYC · ASYM`,bx+12,by+36,11.5,AMB);
  if (cov && w>=1200) {
    const wx=bx+bw+10, ww=w-wx-16, a0=dil?.alternates?.[0], a1=dil?.alternates?.[1];
    box(wx,by-r-12,ww,r*2+24,12,BG,BD,1.5); T('AIRSPACE & ALTERNATES',wx+12,by-25,12,AMB); T(`DEST ${sortie.destStrip.code} · RWY ${pad(rnd(sortie.destStrip.headingDeg/10),2)} LIT AHEAD`,wx+12,by-4,12,GRN);
    if (a0) T(`ALT1 ${a0.strip.code} ${a0.nm.toFixed(1)}NM · FUEL ${a0.fuelMarginKg>=0?'+':''}${a0.fuelMarginKg}KG`,wx+12,by+16,11.5,'#dcecf8','left',1,800);
    if (a1) T(`ALT2 ${a1.strip.code} ${a1.nm.toFixed(1)}NM · WIND ${sortie.front.windDirDeg}°/${sortie.front.windKt}KT`,wx+12,by+36,11.5,'#9ec7e3','left',1,800);
  }
}

function drawWindshieldFrost(w, h, frost, ice) {
  const a=cl(max(frost,ice*.92),.14,1), th=h*.55, rg=(c,al)=>`rgba(${c},${al})`;
  const puff=(cx,cy,r0,r1,al)=>{const g=_c.createRadialGradient(cx,cy,r0,cx,cy,r1);g.addColorStop(0,rg('226,245,255',al));g.addColorStop(.52,rg('192,229,252',al*.46));g.addColorStop(1,rg('175,220,248',0));cir(cx,cy,r1,g);};
  const halo=(x0,y0,x1,y1,rx,ry,rw,rh)=>{const g=_c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,rg('220,244,255',.44+a*.32));g.addColorStop(.45,rg('188,228,252',a*.24));g.addColorStop(1,rg('180,224,250',0));rec(rx,ry,rw,rh,g);};
  _c.save(); _c.beginPath(); _c.rect(0,40,w,th-40); _c.clip();
  halo(0,0,w*.21,0,0,40,w*.22,th-40); halo(w,0,w*.79,0,w*.78,40,w*.22,th-40); halo(0,40,0,40+h*.12,0,40,w,h*.13);
  for(let i=0;i<14;i++){
    const py=54+(i/13)*(th-66), r=(56+((i*31)%44))*(.65+a*.45), al=(.2+((i*17)%10)*.018)*a;
    puff(12+((i*13)%24),py,6,r,al); puff(w-12-((i*19)%24),py,6,r,al);
    if(i<6){puff(58+i*54,48,4,42+((i*11)%24),al*.75); puff(w-58-i*54,48,4,42+((i*13)%24),al*.75);}
  }
  puff(w*.62,48,4,44,.22*a); puff(w*.62,th-8,6,48,.24*a);
  const flk=(x0,y0,ang,len,al)=>{const mx=x0+cos(ang)*len*.52+sin(ang)*len*.1,my=y0+sin(ang)*len*.52-cos(ang)*len*.1,x1=x0+cos(ang)*len,y1=y0+sin(ang)*len;_c.strokeStyle=rg('238,250,255',al);_c.lineWidth=.9;_c.beginPath();_c.moveTo(x0,y0);_c.quadraticCurveTo(mx,my,x1,y1);_c.stroke();for(let k=.35;k<=.8;k+=.22){const bx=x0+(x1-x0)*k,by=y0+(y1-y0)*k,sb=len*(.26-k*.1);ln(bx,by,bx+cos(ang+.52)*sb,by+sin(ang+.52)*sb,rg('238,250,255',al*.65),.65);ln(bx,by,bx+cos(ang-.52)*sb,by+sin(ang-.52)*sb,rg('238,250,255',al*.65),.65);}};
  for(let i=0;i<11;i++){const py=62+(i/10)*(th-84),ln0=(26+((i*29)%30))*(.55+a*.52);flk(18,py,-.28+((i%5)-2)*.18,ln0,.18+a*.22);flk(w-18,py,PI+.28+((i%5)-2)*.18,ln0,.18+a*.22);}
  for(let i=0;i<38;i++){const sd=i%2?w-18-((i*43)%135):18+((i*47)%135),sy=52+((i*89)%(th-64));cir(sd,sy,.9+(i%3)*.55,rg('244,252,255',(.22+(i%4)*.1)*a));}
  _c.strokeStyle=rg('210,238,255',.16); _c.lineWidth=1.5; _c.setLineDash([8,7]); _c.beginPath(); _c.arc(w*.46,th+35,h*.43,PI*1.18,PI*1.82); _c.stroke(); _c.restore();
}

let _c;
const { PI, sin, cos, abs, min, max, round: rnd, floor: flr } = Math, TAU = PI * 2;
const F = '"Segoe UI",system-ui,sans-serif', M = '"JetBrains Mono",Consolas,monospace', W = '#fff', C = 'center', ICE = '#5ee0ff', AMB = '#ffbe55', GLD = '#ffd166', RED = '#ff4238', GRN = '#6ef2b8', BG = 'rgba(8,17,30,.9)', BD = 'rgba(110,180,224,.46)';
const cl = (v, a, b) => max(a, min(b, v)), pad = (n, d) => String(n).padStart(d, '0');
function rec(x,y,w,h,f){_c.fillStyle=f;_c.fillRect(x,y,w,h);}
function ln(x0,y0,x1,y1,col,lw=1.5){_c.strokeStyle=col;_c.lineWidth=lw;_c.beginPath();_c.moveTo(x0,y0);_c.lineTo(x1,y1);_c.stroke();}
function cir(x,y,r,f,s,lw=1.5){_c.beginPath();_c.arc(x,y,r,0,TAU);if(f){_c.fillStyle=f;_c.fill();}if(s){_c.strokeStyle=s;_c.lineWidth=lw;_c.stroke();}}
function tri(x0,y0,x1,y1,x2,y2,f){_c.fillStyle=f;_c.beginPath();_c.moveTo(x0,y0);_c.lineTo(x1,y1);_c.lineTo(x2,y2);_c.closePath();_c.fill();}
function poly(pts,f){_c.fillStyle=f;_c.beginPath();pts.forEach(([x,y],i)=>(i?_c.lineTo(x,y):_c.moveTo(x,y)));_c.closePath();_c.fill();}
function box(x,y,w,h,r,f,s,lw=1.5){_c.beginPath();_c.moveTo(x+r,y);_c.arcTo(x+w,y,x+w,y+h,r);_c.arcTo(x+w,y+h,x,y+h,r);_c.arcTo(x,y+h,x,y,r);_c.arcTo(x,y,x+w,y,r);_c.closePath();if(f){_c.fillStyle=f;_c.fill();}if(s){_c.strokeStyle=s;_c.lineWidth=lw;_c.stroke();}}
function T(s,x,y,sz,col,al='left',mono=1,wt=900){_c.textAlign=al;_c.font=`${wt} ${sz}px ${mono?M:F}`;_c.fillStyle=col;_c.fillText(s,x,y);}
function pill(x,y,w,h,r,f,s,lbl,sz,col,lw=1.5,mono=1,wt=900){box(x,y,w,h,r,f,s,lw);T(lbl,x+w/2,y+h*.69,sz,col,C,mono,wt);}
