/* Dependency-free SVG charts. Gaps remain unconnected when no survey data exist. */
const number = Number.isFinite;
const clean = a => a.filter(number);
const avg = a => {const b=clean(a); return b.length ? b.reduce((x,y)=>x+y,0)/b.length : null};
const fmt = (x,k=2) => number(x) ? x.toFixed(k).replace(/^-/,'−') : '—';
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = s=>document.querySelector(s);
const short = (s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
const contiguous = a=>{
  const blocks=[];let current=[];
  a.forEach((v,i)=>{if(!number(v)){current=[];return}if(!current.length)blocks.push(current);current.push(i)});
  return blocks;
};
function spark(vals,c){
  const v=clean(vals);if(v.length<2)return '';
  let lo=Math.min(...v),hi=Math.max(...v), range=hi-lo||1;
  let pts=v.map((x,i)=>`${2+i*84/(v.length-1)},${32-26*(x-lo)/range}`).join(' ');
  return `<svg aria-hidden="true" class="spark" viewBox="0 0 88 38"><polygon points="2,37 ${pts} 86,37" fill="${c}" opacity=".085"/><polyline points="${pts}" stroke="${c}" stroke-width="1.7" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function ticks(low,high,n){
  if((high||low)&&Math.abs(high)<1e-200&&Math.abs(low)<1e-200)return [0,1e-200];
  if(low===high){low-=low===0?0:Math.abs(low)*.05;high+=Math.abs(high)*.05||1}
  const un=(high-low)/n,p=10**Math.floor(Math.log10(un));
  let step=([1,1.5,2,2.5,3,4,5,6,8,10].find(i=>i*p>=un)||10)*p;
  let a=Math.floor(low/step+1e-8),b=Math.ceil(high/step-1e-8);
  return Array.from({length:Math.max(2,b-a+1)},(_,i)=>+((a+i)*step).toPrecision(10));
}
function drawChart(view){
 const box=$('#plot'); if(!box)return;
 let {labels,series,unit,title,band,bar,focus,percentBound}=view;
 let w=Math.max(200,box.clientWidth),mobile=w<590,N=labels.length,expanded=!!$('.plotcard.big');
 let C=series.length, h=bar?Math.max(262,N*(34+12*C)+45):expanded?Math.max(320,innerHeight-245):Math.max(265,Math.min(390,innerHeight*.355));
 let left=bar?Math.min(mobile?135:265,w*.37,Math.max(80,Math.max(...labels.map(x=>x.length))*6.2+15)):mobile?39:51;
 let right=bar?47:mobile?15:24, top=bar?9:26,bottom=bar?39:38, pw=w-left-right, ph=h-bottom-top;
 let min=[],max=[];
 for(const a of series){
   const upper=a.values.map((v,i)=>number(v)?v+(band?a.sd?.[i]||0:0):null),
   lower=a.values.map((v,i)=>number(v)?v-(band?a.sd?.[i]||0:0):null);
   a.hi=upper.map(v=>number(v)&&percentBound?Math.min(v,100):v);
   a.lo=lower.map(v=>number(v)&&percentBound?Math.max(v,0):v);
   min.push(...clean(a.lo));max.push(...clean(a.hi));
 }
 if(!min.length||!N){box.innerHTML='<div class="loading">No observations in this selection. Try another series or period.</div>';return}
 let mn=Math.min(...min),mx=Math.max(...max);
 if(bar||view.zero||mn>=0&&mn<.35*mx){mn=Math.min(0,mn);mx=Math.max(0,mx)}
 const grid=ticks(mn,mx,bar&&mobile?3:6),lo=grid[0],hi=grid.at(-1),q=x=>left+(x-lo)*pw/(hi-lo);
 const X=i=>left+pw*(N>1?i/(N-1):.5),Y=y=>top+ph*(1-(y-lo)/(hi-lo)),B=i=>top+ph*(i+.5)/N;
 const text=(x,y,t,anchor='middle',fill='#687a91',size=11.5)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}">${esc(t)}</text>`;
 const line=(x,y,X,Y,color='#e7edf3',attr='')=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" ${attr}/>`;
 const circle=(x,y,r,fill,stroke='#fff',sw=1.2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
 let html=`<svg xmlns="http://www.w3.org/2000/svg" class="chart" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" tabindex="0" aria-label="${esc(title)}. Use arrow keys to inspect values." style="font-family:Arial,sans-serif"><rect width="100%" height="100%" fill="white"/>`;
 const fmtTick=x=>String(+x.toPrecision(5)).replace(/^-/,'−');
 if(bar){
   for(const v of grid)html+=line(q(v),top,q(v),h-bottom,v===0?'#b3c2d6':'#edf1f6')+text(q(v),h-15,fmtTick(v)+(unit==='%'||unit==='×'?unit:''));
   if(unit==='pp')html+=text(left-10,h-15,'pp','end');
   const step=Math.min(17,(ph/N-12)/C);
   for(let i=0;i<N;i++){
     let parts=[''],maxlen=Math.max(8,Math.floor((left-8)/(mobile?5.4:6.25)));
     for(const word of labels[i].split(' ')){
       let s=(parts.at(-1)+' '+word).trim();
       if(s.length>maxlen&&parts.at(-1))parts.push(word);else parts[parts.length-1]=s;
     }
     parts=parts.slice(0,3);
     parts.forEach((s,j)=>{html+=text(left-10,B(i)+4+(j-(parts.length-1)/2)*13,short(s,maxlen+1),'end','#455973',mobile?10.5:12)});
     series.forEach((a,j)=>{
        let v=a.values[i]; if(!number(v))return;
        let y=B(i)+(j-(C-1)/2)*step;
        html+=`<rect x="${Math.min(q(v),q(0))}" y="${y-step*.395}" width="${Math.abs(q(v)-q(0))}" height="${step*.79}" rx="2.5" fill="${a.color}"/>`;
        if(!mobile||C===1)html+=text(q(v)+5,y+3.7,v!==0&&Math.abs(v)<.001?v.toExponential(1):fmt(v,Math.abs(v)<1?3:2),'start',v<0&&Math.abs(q(v)-q(0))>48?'white':'#344966',10.5);
     });
   }
 }else{
   if(unit==='pp')html+=text(left-10,15,'pp','end');
   const marker=labels.map((l,i)=>[l,i]).filter(([l])=>l>='2021Q3'&&l<='2023Q4');
   if(view.era&&marker.length&&N>2&&marker.length<N){
     const x1=Math.max(left,X(marker[0][1])-pw/(N-1)/2),x2=Math.min(w-right,X(marker.at(-1)[1])+pw/(N-1)/2);
     html+=`<rect x="${x1}" y="${top}" width="${x2-x1}" height="${ph}" fill="#f3f5f9"/>`;
     if(x2-x1>92)html+=text((x1+x2)/2,15,'Inflation surge','middle','#75859d',11);
   }
   for(const v of grid){
     html+=line(left,Y(v),w-right,Y(v),v===0?'#c3cddc':'#e7edf3');
     html+=text(left-10,Y(v)+4,fmtTick(v)+(unit==='%'||unit==='×'?unit:''),'end');
   }
   const every=Math.max(1,Math.ceil(N/(pw/61)));
   let last=-100;
   labels.forEach((s,i)=>{
     let label=N>12?s.slice(0,4):N>6&&s.slice(-2)===labels[0].slice(-2)&&s.slice(-2)===labels.at(-1).slice(-2)?s.slice(0,4):s;
     let ok=N>12?(i===0||s.endsWith('Q1')):i%every===0;
     if(ok&&X(i)-last>(label.length===4?45:61)){
       last=X(i);html+=text(Math.min(w-25,X(i)),h-13,label);
     }
   });
   for(const a of series){
     if(!band||!a.sd)continue;
     for(const b of contiguous(a.sd.map((v,i)=>number(a.values[i])?v:null))){
       if(b.length===1){const i=b[0];html+=line(X(i),Y(a.lo[i]),X(i),Y(a.hi[i]),a.color,'stroke-width="2.5" opacity=".55"');continue}
       let pts=[...b.map(i=>[X(i),Y(a.lo[i])]),...b.slice().reverse().map(i=>[X(i),Y(a.hi[i])])];
       html+=`<polygon points="${pts.join(' ')}" fill="${a.color}" opacity=".12"/>`;
     }
   }
   for(const a of series.slice().reverse()){
     for(const b of contiguous(a.values)){
        const points=b.map(i=>[X(i),Y(a.values[i])]);
        html+=`<polyline points="${points.join(' ')}" stroke="${a.color}" stroke-width="${a.dash?2.45:2.7}" stroke-linecap="round" stroke-linejoin="round" ${a.dash?'stroke-dasharray="6 5"':''} fill="none"/>`;
        for(let i of b)if(a.after?.[i]||N<=12||i===b.at(-1)||(!mobile&&C<=3&& !a.dash))html+=circle(X(i),Y(a.values[i]),i===b.at(-1)||N<=12?3.7:2.8,a.after?.[i]?'white':a.color,a.after?.[i]?a.color:'#fff',a.after?.[i]?1.7:1.1);
     }
   }
 }
 box.innerHTML=html+'<g id="cursor"></g></svg><div class="tip" hidden></div>';
 const svg=box.querySelector('svg'), cursor=$('#cursor'),tip=box.querySelector('.tip');
 let index=0;
 function show(i){
   index=Math.max(0,Math.min(N-1,i));
   let x=bar?left+pw*.55:X(index),y=bar?B(index):top+8;
   let overlay=bar?'':line(x,top,x,h-bottom,'#899ab0','stroke-dasharray="4 3"');
   let txt='<h3>'+esc(labels[index])+'</h3>';
   for(const s of series){
     const v=s.values[index];if(!number(v))continue;
     if(!bar)overlay+=circle(x,Y(v),4.6,s.color,'white',1.8);
     txt+=`<div><span class="dot" style="--c:${s.color}"></span>${esc(s.name)}${s.after?.[index]?' ◯':''}<b>${fmt(v,unit==='%'?2:3)}${unit==='%'?'%':' '+esc(unit)}</b></div>`;
     if(band&&number(s.sd?.[index]))txt+=`<small>SD ${fmt(s.sd[index],3)} pp</small>`;
   }
   tip.innerHTML=txt;tip.hidden=false;cursor.innerHTML=overlay;
   tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x+tip.offsetWidth+20>w?x-15-tip.offsetWidth:x+16))+'px';
   tip.style.top=Math.max(0,Math.min(h-tip.offsetHeight,y))+'px';
 }
 function hover(e){const r=svg.getBoundingClientRect();show(bar?Math.floor((e.clientY-r.top-top)*N/ph):Math.round((e.clientX-r.left-left)*(N-1)/pw))}
 const hide=()=>{cursor.innerHTML='';tip.hidden=true};
 svg.onpointermove=hover;svg.onpointerdown=hover;svg.onpointerleave=hide;svg.onblur=hide;
 svg.onkeydown=e=>{if(e.key==='Escape')hide();if(e.key.startsWith('Arrow')){e.preventDefault();show(index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1))}};
}
function exportedSVG(view,subtitle){
 const chart=$('#plot svg');if(!chart)return null;
 const copy=chart.cloneNode(true);copy.querySelector('#cursor')?.remove();
 const w=+copy.getAttribute('width'),h=+copy.getAttribute('height');
 const W=Math.max(w+56,700),space=Math.floor((W-60)/7),wrap=t=>{
   const lines=[''];for(const word of t.split(' ')){if((lines.at(-1)+' '+word).length>space)lines.push('');lines[lines.length-1]+=word+' '}return lines;
 };
 let top=47,body=`<text x="28" y="30" font-size="18" font-weight="bold">${esc(view.title)}</text>`;
 for(const row of wrap(subtitle)){top+=14;body+=`<text x="28" y="${top}" fill="#52647d" font-size="12">${esc(row)}</text>`}
 let x=28;top+=24;
 for(const s of view.series){
   let len=s.name.length*7+45;if(x+len>W-25){x=28;top+=22}
   body+=`<line x1="${x}" x2="${x+19}" y1="${top-4}" y2="${top-4}" stroke="${s.color}" stroke-width="3" ${s.dash?'stroke-dasharray="5 3"':''}/><text x="${x+25}" y="${top}" font-size="12">${esc(s.name)}</text>`;x+=len;
 }
 top+=13;const H=top+h+40;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Arial, sans-serif" viewBox="0 0 ${W} ${H}" fill="#17263d"><rect width="100%" height="100%" fill="white"/>${body}<g transform="translate(${(W-w)/2},${top})">${copy.innerHTML}</g><text x="28" y="${H-14}" font-size="11" fill="#687a91">SoFIE Explorer  ·  Puzzello &amp; Zarifhonarvar (2026)${view.band?'  ·  Shading shows ±1 cross-firm SD.':''}</text></svg>`
}
