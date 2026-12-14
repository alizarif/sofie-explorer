const pages={
 forecasts:['Forecast explorer','Inflation expectations','Compare simulated forecasts with the Cleveland Fed’s Survey of Firms’ Inflation Expectations.','graph'],
 models:['Compare models','Model comparison','Compare model families, repeated runs and six-model pools for the same respondent.','layers'],
 narratives:['Executive narratives','Executive narratives','Explore the topics and language executives use to explain their forecasts.','text'],
 memory:['Memory','Memory and benchmarks','Compare forecasts with and without access to past answers and published survey results.','clock'],
 pilots:['Role disagreement','Role disagreement','How much do executives disagree when their information, roles or underlying models change?','users'],
 treatment:['Information effects','Information treatments','Explore how 3,000 simulated firms revise their forecasts after receiving new information.','sliders'],
 retro:['Retrospective survey','Retrospective survey','Explore ten additional survey questions, including waves before SoFIE began asking them.','history'],
 cutoffs:['Model cutoffs','Knowledge cutoffs','Compare forecasts before and after the model’s reported knowledge boundary.','calendar'],
 profiles:['Large sample','Large and regional samples','Compare July 2026 national CPI forecasts across 63,956 synthetic U.S. firm profiles.','grid'],
 tables:['Paper tables','Paper tables','Browse, sort and download the eight main tables and 42 appendix tables.','table'],
 methods:['About the study','About the study','A companion to the December 2026 research paper.','info']
};
const icons={
 graph:'M3 3v18h18M6 15l5-6 4 3 6-8',layers:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
 text:'M4 5h16M4 10h11M4 15h16M4 20h8',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 users:'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 5 5v1',
 sliders:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 history:'M3 4v5h5M3 9a9 9 0 1 1 0 7M12 7v5l-3 2',calendar:'M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1zM7 3v4m10-4v4M3 10h18',
 table:'M3 4h18v16H3zM3 9h18M3 14.5h18M10 9v11',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.4',
 down:'m6 9 6 6 6-6',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',plus:'M4 12h16M12 4v16',close:'M5 5l14 14M19 5 5 19',
 share:'M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7-7L11 5M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 0 0 7 7l2-2',
 download:'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',sort:'m8 10 4-4 4 4m-8 4 4 4 4-4'
};
const ico=(k,n=17)=>`<svg class="ic" aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
const btn=(a,ic,name,cl='square',show=false)=>`<button data-act="${a}" class="${cl}" title="${name}" aria-label="${name}">${ico(ic)}${show?'<span>'+name+'</span>':''}</button>`;
const navgroups={Explore:['forecasts','models','narratives'],Experiments:['memory','pilots','treatment','retro','cutoffs','profiles'],Reference:['tables','methods']};
$('#nav').innerHTML=Object.entries(navgroups).map(([k,ids])=>`<h3>${k.toUpperCase()}</h3>`+ids.map(id=>`<a href="#${id}">${ico(pages[id][3],18)}${pages[id][0]}</a>`).join('')).join('');
let page,s,view,menu='',big=false,sort=-1,dir=1,query='',pg=0,tab='summary',table,filtered=[],messaging;
function message(t){clearTimeout(messaging);$('#notice').textContent=t;messaging=setTimeout(()=>$('#notice').textContent='',2900)}
function route(){
 const [path,params]=location.hash.slice(1).split('?');
 if(path==='main'&&view){remember();$('#main').focus();return}
 page=Object.hasOwn(pages,path)?path:'forecasts';
 s=Object.fromEntries([...new URLSearchParams(params)].filter(([k,v])=>/^[a-z]+$/.test(k)&&v.length<500));
 big=false;menu='';tab=s.tab==='quarterly'?'quarterly':'summary';query=String(s.search||'');resetTable();
 if(page==='tables'){
   sort=/^\d+$/.test(s.sort||'')?Number(s.sort):-1;
   dir=s.order==='desc'?-1:1;
   pg=/^\d+$/.test(s.pg||'')?Math.min(500,Number(s.pg)):0;
 }
 document.body.classList.remove('open');window.scrollTo(0,0);draw();
}
function resetTable(){sort=-1;dir=1;pg=0}
function remember(){
 if(page==='tables'){
   if(sort<0){delete s.sort;delete s.order}else{s.sort=String(sort);s.order=dir>0?'asc':'desc'}
   if(pg)s.pg=String(pg);else delete s.pg;
 }
 const u=new URLSearchParams(s);
 history.replaceState(null,'','#'+page+(u.size?'?'+u:''));
}
function picker([k,label,options],i=1){
 return `<label class="field ${i===0?'wide':''}">${esc(label)}<select data-key="${k}" aria-label="${esc(label)}" title="${esc(options.find(([v])=>v===s[k])?.[1])}">${options.map(([value,name])=>`<option value="${esc(value)}" ${s[k]===value?'selected':''}>${esc(name)}</option>`).join('')}</select>${ico('down',15)}</label>`;
}
function period(){
 const a=view.labelsAll,opts=a.map(w=>[w,w]),active=s.start===a[0]&&s.end===a.at(-1);
 const presets=[['All waves',a[0],a.at(-1)],['Before the surge','2018Q2','2021Q2'],['Inflation surge','2021Q3','2023Q4'],['After the surge','2024Q1','2026Q1'],['Since 2023Q4','2023Q4','2026Q4']];
 return `<div class="field pop">Period<button class="datebtn" data-act="period" aria-haspopup="true" aria-expanded="${menu==='period'}">${ico('calendar',15)}<span class="label">${active?'All waves':s.start+' – '+s.end}</span>${ico('down',15)}</button>
 ${menu==='period'?`<div class="menu"><div class="range"><div class="row">${picker(['start','From',opts])}${picker(['end','To',opts])}</div><div class="preset">${presets.map(([t,l,r])=>{let b=a.filter(w=>w>=l&&w<=r);return b.length?`<button data-act="range" data-value="${b[0]}|${b.at(-1)}">${t} · ${b.length} waves</button>`:''}).join('')}</div></div></div>`:''}</div>`
}
const methodText=`<article class="card methods">
<h2>Simulating Firms’ Inflation Expectations with a Multi-Agent AI Framework</h2>
<p>Daniela Puzzello and Ali Zarifhonarvar study how executive forecasts combine into a firm’s view of inflation. This dashboard compares simulations with published statistics from the Federal Reserve Bank of Cleveland’s Survey of Firms’ Inflation Expectations (SoFIE). The 32 original waves run from 2018Q2 to 2026Q1.</p>
<h2>Who answers?</h2>
<p>Each simulated firm has a CEO, CFO, CMO and COO. The Chairman synthesizes the four forecasts and explanations. The executive mean gives each executive equal weight. The Generic forecaster answers separately without an executive role. For the survey wording, see <a href="#tables?table=A1">Table A1</a>.</p>
<h2>How to read the charts</h2>
<p>Choose a series in the legend to hide it, or use the series menu to compare respondents. The first active simulated series determines the summary cards. The paper tables let you plot any numeric column for the visible rows. Choose a period or use the arrow keys on a chart to inspect individual waves. The shaded interval marks 2021Q3–2023Q4 where shown.</p>
<p>The mean gives each wave equal weight. Cross-firm SD measures the spread of forecasts across firms for a given respondent. Bands show one cross-firm standard deviation on each side of the wave mean. Within-board disagreement averages the standard deviation across four roles inside each firm. The series measure different sources of dispersion.</p>
<h2>Accuracy and coverage</h2>
<p>Bias is the average forecast minus SoFIE. RMSE is the square root of the average squared difference. MAE averages absolute differences. Only waves observed in both series enter these comparisons. The chart statistics use wave means, while several paper tables pool firm observations. Changes are measured in percentage points (pp). A dash indicates missing or undefined data.</p>
<p>The six-model pools combine each seat’s answers within a firm before averaging over firms. Ten-trial means are rounded at the firm level to four decimals. The median series uses the submitted forecast closest to the median. Survey benchmarks remain national when a subgroup is selected. Small simulated groups are omitted from the interactive breakdowns.</p>
<h2>Memory and information</h2>
<p>E0 provides no history. E1 supplies the agent’s own prior forecasts. E2 uses earlier SoFIE means, and E3 adds past SDs. E3′ explicitly directs attention to disagreement. E4 combines the agent’s own history with past survey means. The randomized information experiment compares changes in forecasts with the changes in the control arm.</p>
<h2>Sources and scope</h2>
<p>The December 2026 replication includes simulated forecasts, annotations and published aggregates. Additional benchmarks use the New York Fed’s SCE, the Philadelphia Fed’s SPF and BLS CPI-U. Regional profiles use the 2022 Census Statistics of U.S. Businesses. All firm-level responses are synthetic. Figures for earlier dates are retrospective simulations. This independent research companion is unaffiliated with the Federal Reserve.</p>
<p>The narrative analysis uses archived scores and fitted text statistics. Table A16 retains the recorded outliers. Twelve explanations have a complexity score of 6 and one CFO explanation has a confidence score of 5.</p></article>`;
function headers(){
 let [,title,desc]=pages[page];
 document.title=title+' · SoFIE Explorer';
 return `<header><div><h1>${title}</h1><p class="desc">${desc}</p></div><div class="actions">${btn('share','share','Share view','btn',true)}
 ${page==='methods'?'':`<div class="pop"><button class="btn primary" data-act="export" aria-label="Export" aria-haspopup="true" aria-expanded="${menu==='export'}">${ico('download',16)}<span>Export</span>${ico('down',14)}</button>
 ${menu==='export'?`<div class="menu">${page==='tables'&&!s.metric?'':'<button data-act="plotcsv">Chart data · CSV</button><button data-act="png">Chart image · PNG</button><button data-act="svg">Vector chart · SVG</button>'}<button data-act="csv">Filtered table · CSV</button><button data-act="print">Print or save PDF</button></div>`:''}</div>`}
 </div></header>`;
}
function legend(){
 return `<div class="legend">${view.series.map(a=>`<button class="leg" data-act="toggle" data-value="${esc(a.id)}" ${view.bar||view.series.length===1?'disabled style="opacity:1;cursor:default"':''} title="${view.bar?'Series':'Hide series'}"><svg width="22" height="10"><path d="M1 5h20" stroke="${a.color}" stroke-width="2.8" ${a.dash?'stroke-dasharray="5 3"':''}/>${a.dash?'':`<circle cx="11" cy="5" r="3.3" fill="${a.color}"/>`}</svg>${esc(a.name)}</button>`).join('')}
 ${view.bar?'':`<div class="pop"><button class="add" data-act="series" aria-haspopup="true" aria-expanded="${menu==='series'}">${ico('plus',14)} Series</button>
 ${menu==='series'?`<div class="menu seriesmenu"><h3>Displayed series</h3>${['CEO','CFO','CMO','COO'].every(id=>view.candidates.some(a=>a.id===id))?'<button data-act="preset" data-value="CEO|CFO|CMO|COO">Compare four executives</button>':''}${page==='models'?'<button data-act="preset" data-value="gpt-4o-mini|gpt-4o-mini-repeat|gpt-4o-mini-titles">Compare GPT-4o mini runs</button>':''}${view.candidates.map(a=>`<label class="check"><input type="checkbox" data-series="${esc(a.id)}" ${view.series.some(v=>a.id===v.id)?'checked':''}>${esc(a.name)}</label>`).join('')}<button data-act="done">Done</button></div>`:''}</div>`}
 ${view.canBand?`<label class="switch"><input type="checkbox" id="band" ${view.band?'checked':''}>±1 SD bands</label>`:''}</div>`;
}
function cards(){
 return `<div class="metrics">${view.metrics.map(([k,v,h,a,c])=>`<div class="stat"><div class="top">${c?`<span class="dot" style="--c:${c}"></span>`:''}${esc(k)}</div><div class="row"><div class="value">${esc(v).replace(/( pp|%|×)$/,'<small>$1</small>')}</div>${a?spark(a,c):''}</div><p>${esc(h)}</p></div>`).join('')}</div>`
}
function draw(){
 document.querySelectorAll('#nav a').forEach(a=>{let active=a.hash==='#'+page;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const isTable=page==='tables',about=page==='methods',bar=['treatment','profiles','pilots'].includes(page);
 if(isTable){
   if(!Object.hasOwn(DATA.tables,s.table))s.table='1';
   view={fields:[['table','Select a table',Object.entries(DATA.tables).map(([k,v])=>[k,'Table '+k+'  ·  '+v.title])]],table:DATA.tables[s.table],title:DATA.tables[s.table].title};
   const {headers,rows}=view.table;
   if(sort>=headers.length)sort=-1;
   const opts=headers.flatMap((h,i)=>rows.some(row=>number(row[i]))?[[String(i),h]]:[]);
   if(!opts.some(([k])=>k===s.metric))s.metric='';
   if(opts.length)view.fields.push(['metric','Plot a column',[['','Table only'],...opts]]);
 }else if(!about){
   view=bar?{...crossView(page,s),bar:true}:timeView(page,s);
   if(view.labelsAll){s.tab=tab;if(!s.start)delete s.start}
 }
 let out=headers();
 if(about)out+=methodText;
 else{
  out+=`<div class="filters">${view.fields.map(picker).join('')}${view.labelsAll?period():''}${btn('reset','history','Reset filters','square reset')}</div>`;
  if(isTable&&s.metric)out+='<div id="tableplot"></div>';
  if(!isTable){
   out+=cards()+`<section class="card plotcard ${big?'big':''}"><div class="cardhead"><h2>${esc(view.title)}</h2><div class="tool">
   ${view.how&&Object.keys(view.how).length>1?`<div class="segments">${Object.entries(view.how).map(([k,v])=>`<button data-act="mode" data-value="${k}" class="${s.mode===k?'on':''}" aria-pressed="${s.mode===k}">${v}</button>`).join('')}</div>`:''}
   ${btn('big',big?'close':'expand',big?'Close chart':'Expand chart')}</div></div>${legend()}<div id="plot"></div>
   <div class="note">${ico('info',15)}<div>${esc(view.note)} <a href="#tables?table=${view.paper}">Table ${view.paper} ↗</a></div></div></section>`
  }
  out+=`<section class="card"><div class="tabletop">${view.summary?`<div class="tabs"><button class="${tab==='summary'?'on':''}" data-act="summary">Series summary</button><button class="${tab==='quarterly'?'on':''}" data-act="quarterly">Wave data</button></div>`:`<h2>${isTable?'Table '+esc(s.table)+' · '+esc(view.title):'Comparison data'}</h2>`}<div class="actions"><div class="search">${ico('search',15)}<input type="search" aria-label="Filter table rows" placeholder="Filter rows…" value="${esc(query)}"></div>${btn('csv','download','Download table CSV')}</div></div><div id="grid"></div></section>
  <div class="under">Puzzello &amp; Zarifhonarvar (2026) · <a class="textlink" href="#methods">Methods and sources</a></div>`
 }
 $('#main').innerHTML='<div class="content">'+out+'</div>';
 if(!about){if(!isTable)drawChart(view);drawTable()}
 remember();
 const pop=$('.menu');if(pop&&innerWidth>745){const r=pop.getBoundingClientRect();if(r.right>innerWidth-10){pop.style.left='auto';pop.style.right='0'}if(r.bottom>innerHeight-8&&r.top>r.height+30){pop.style.bottom='calc(100% + 6px)';pop.style.top='auto'}}
}
const cell=v=>v==null?'—':typeof v==='boolean'?(v?'Yes':'No'):number(v)?(Number.isInteger(v)?v.toLocaleString('en-US'):Math.abs(v)<.001?v.toExponential(2):fmt(v,3)):esc(v);
function tablePlot(slice){
 const i=+s.metric,{headers,rows}=table;
 const text= headers.map((_,j)=>j).filter(j=>rows.some(row=>typeof row[j]==='string'&&row[j].length>0&&row[j].length<55)).filter(j=>!['stars','significance','published stars'].includes(headers[j].toLowerCase()));
 const col=headers[i], subset=slice.filter(row=>number(row[i]));
 const labels=subset.map((row,n)=>{
   const parts=text.map(j=>row[j]).filter(Boolean).slice(0,4);
   if(/^A3[0-4]$/.test(s.table))parts.push('Spec. '+row[1]);
   return parts.join(' · ')||'Row '+(pg*20+n+1);
 });
 view.bar=true;view.unit='';view.labels=labels;view.series=[{name:col,color:'#225bd5',values:subset.map(r=>r[i])}];
 view.title='Table '+s.table+' · '+col;
 $('#tableplot').innerHTML=`<section class="card plotcard"><div class="cardhead"><h2>${esc(view.title)}</h2>${btn('png','download','Download plot PNG')}</div><div id="plot"></div><div class="note">${ico('info',15)} Plots numeric entries on this page. Filter or sort the table to change the rows shown.</div></section>`;
 drawChart(view);
}
function drawTable(){
 table=view.table||view[tab];
 const {headers,rows}=table;
 filtered=rows.filter(r=>!query||r.some(v=>String(v??'').toLowerCase().includes(query.toLowerCase())));
 if(sort>=0)filtered.sort((a,b)=>{let x=a[sort],y=b[sort];if(x==null||y==null)return (x==null)-(y==null);return dir*(number(x)&&number(y)?x-y:String(x).localeCompare(String(y),undefined,{numeric:true}))});
 const n=page==='tables'?20:10,N=filtered.length;pg=Math.min(pg,Math.max(0,Math.ceil(N/n)-1));
 if(page==='tables'&&s.metric)tablePlot(filtered.slice(pg*n,pg*n+n));
 const header=headers.map((h,i)=>`<th><button data-act="sort" data-value="${i}">${esc(h)} ${i===sort?dir===1?'↑':'↓':ico('sort',13)}</button></th>`).join('');
 const cells=filtered.slice(pg*n,pg*n+n).map(row=>`<tr>${row.map((v,i)=>{
   let a=!i&&view.series?.find(t=>t.name===v);
   return `<td class="${typeof v==='string'&&v.length>42?'wrapcell':typeof v==='string'&&v.length>17?'textcell':''}">${a?`<span class="dot" style="--c:${a.color}"></span>`:''}${cell(v)}</td>`}).join('')}</tr>`).join('');
 $('#grid').innerHTML=`<div class="tablewrap"><table><thead><tr>${header}</tr></thead><tbody>${cells||`<tr><td colspan="${headers.length}">No matching rows</td></tr>`}</tbody></table></div><div class="pager">${N?`${pg*n+1}–${Math.min(N,pg*n+n)} of ${N} rows`:'0 rows'}${N>n?`<div class="pagebtn"><button class="square" data-act="prev" aria-label="Previous page" ${pg?'':'disabled'}>${ico('left')}</button>${pg+1} / ${Math.ceil(N/n)}<button class="square" data-act="next" aria-label="Next page" ${pg*n+n>=N?'disabled':''}>${ico('right')}</button></div>`:''}</div>`;
}
function download(blob,name){
 const link=document.createElement('a');link.download='sofie-'+page+'-'+name;link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
}
function csv(headers,rows,name){
 const items=[headers,...rows].map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
 download(new Blob(['\uFEFF',items],{type:'text/csv;charset=utf-8'}),name+'.csv');
}
function exportChart(type){
 if(type==='plotcsv'){
  const cols=[['Wave',view.labels]];
  if(view.bar){csv(['Category',...view.series.map(a=>a.name)],view.labels.map((l,i)=>[l,...view.series.map(a=>a.values[i])]),'chart');return}
  for(const a of view.series){cols.push([a.name+' '+view.unit,a.values]);if(clean(a.counts).length)cols.push([a.name+' n',a.counts]);if(s.mode==='mean'&&clean(a.sd).length)cols.push([a.name+' SD',a.sd])}
  csv(cols.map(x=>x[0]),view.labels.map((_,i)=>cols.map(c=>c[1][i])),'waves');return;
 }
 const source=exportedSVG(view,[...view.fields.map(([k,,opts])=>opts.find(x=>x[0]===s[k])?.[1]),...(view.bar?[]:[s.start+' – '+s.end]),view.unit].filter(Boolean).join(' · '));
 if(!source){message('No chart to export');return}
 const blob=new Blob([source],{type:'image/svg+xml;charset=utf-8'});
 if(type==='svg'){download(blob,'chart.svg');return}
 const img=new Image();img.onload=()=>{let canvas=document.createElement('canvas');canvas.width=img.width*2;canvas.height=img.height*2;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(img.src);canvas.toBlob(b=>download(b,'chart.png'))};
 img.onerror=()=>message('Image export unavailable. Try SVG.');img.src=URL.createObjectURL(blob);
}
function toggle(id){
 const list=s.series.split('|');
 const next=list.includes(id)?list.filter(x=>x!==id):list.concat(id);
 if(!next.some(x=>x!=='survey')){message('Keep one simulated series selected');return}
 s.series=next.join('|');
}
function changed(){pg=0;query='';delete s.search;resetTable();draw()}
function closeMenu(){menu='';$('.menu')?.remove();document.querySelectorAll('[aria-expanded=true]').forEach(x=>x.setAttribute('aria-expanded','false'))}
document.addEventListener('change',e=>{
 const t=e.target,k=t.dataset.key;
 if(k){
   s[k]=t.value;if(k==='table')s.metric='';if(k==='metric'){draw();return}
   if(['start','end'].includes(k)){if(s.start>s.end)s[k==='start'?'end':'start']=t.value}
   else{
     menu='';
     if(['question','focus','phase','model'].includes(k)){delete s.start;delete s.end}
     if(['model','focus','question'].includes(k))delete s.series;
     if(k==='question'||k==='focus')delete s.mode;
   }
 }else if(t.id==='band')s.band=t.checked?'1':'0';
 else if(t.dataset.series)toggle(t.dataset.series);
 else return;
 changed();
});
document.addEventListener('input',e=>{if(e.target.type==='search'){query=e.target.value;pg=0;if(query)s.search=query;else delete s.search;remember();drawTable()}});
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]'),a=el?.dataset.act,v=el?.dataset.value;
 if(!e.target.closest('.pop')||a==='done')closeMenu();
 if(e.target.closest('a')){document.body.classList.remove('open');if(e.target.closest('a').hash===location.hash)route();return}
 if(!a)return;
 if(a==='nav'){document.body.classList.toggle('open');return}
 if(['series','export','period'].includes(a)){menu=menu===a?'':a;draw();return}
 closeMenu();
 if(a==='share'){try{await navigator.clipboard.writeText(location.href);message('Link copied with current filters')}catch{prompt('Copy this link',location.href)}return}
 if(a==='print'){window.print();return}
 if(a==='csv'){csv(table.headers,filtered,page==='tables'?'table-'+s.table:view.table?'comparison':tab);return}
 if(['png','svg','plotcsv'].includes(a)){exportChart(a);return}
 if(a==='sort'){dir=sort===+v?-dir:1;sort=+v;pg=0;drawTable();remember();return}
 if(['prev','next'].includes(a)){pg+=a==='prev'?-1:1;drawTable();remember();return}
 if(a==='big'){big=!big;draw();return}
 if(a==='done')return;
 if(a==='preset')s.series=v;
 if(a==='reset'){s={};tab='summary'}
 if(a==='range')[s.start,s.end]=v.split('|');
 if(a==='mode'){s.mode=v;if(v!=='gap'&&view.candidates?.every(x=>x.id!=='survey'))s.series+='|survey'}
 if(a==='toggle')toggle(v);
 if(['summary','quarterly'].includes(a))tab=a;
 changed();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('open');if(menu)closeMenu();else if(big){big=false;draw()}}});
let pending;
window.onresize=()=>{clearTimeout(pending);pending=setTimeout(()=>{if($('#plot'))drawChart(view)},80)};
window.onhashchange=route;
route();
