const pages={
 forecasts:['Forecast explorer','Inflation expectations','Compare simulated forecasts with the Cleveland Fed’s Survey of Firms’ Inflation Expectations.','graph'],
 narratives:['Executive narratives','Executive narratives','Explore the topics and language executives use to explain their forecasts.','text'],
 memory:['Memory','Memory and benchmarks','Compare forecasts with and without access to past answers and published survey results.','clock'],
 retro:['Retrospective survey','Retrospective survey','Explore ten additional survey questions, including waves before SoFIE began asking them.','history'],
 cutoffs:['Model cutoffs','Knowledge cutoffs','Compare forecasts before and after the model’s reported knowledge boundary.','calendar'],
 tables:['Paper tables','Paper tables','Filter, sort and plot results from the eight main tables and 42 appendix tables.','table'],
 methods:['About the study','About the study','','info']
};
const icons={
 graph:'M3 3v18h18M6 15l5-6 4 3 6-8',
 text:'M4 5h16M4 10h11M4 15h16M4 20h8',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 history:'M3 4v5h5M3 9a9 9 0 1 1 0 7M12 7v5l-3 2',calendar:'M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1zM7 3v4m10-4v4M3 10h18',
 table:'M3 4h18v16H3zM3 9h18M3 14.5h18M10 9v11',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.4',
 down:'m6 9 6 6 6-6',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',plus:'M4 12h16M12 4v16',close:'M5 5l14 14M19 5 5 19',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',sort:'m8 10 4-4 4 4m-8 4 4 4 4-4'
};
const ico=(k,n=17)=>`<svg class="ic" aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
const btn=(a,ic,name,cl='square')=>`<button data-act="${a}" class="${cl}" title="${name}" aria-label="${name}">${ico(ic)}</button>`;
const navgroups={Explore:['forecasts','narratives'],Experiments:['memory','retro','cutoffs'],Reference:['tables','methods']};
$('#nav').innerHTML=Object.entries(navgroups).map(([k,ids])=>`<h3>${k.toUpperCase()}</h3>`+ids.map(id=>`<a href="#${id}">${ico(pages[id][3],18)}${pages[id][0]}</a>`).join('')).join('');
let page,s,view,menu='',big=false,sort=-1,dir=1,query='',pg=0,tab='summary',table,filtered=[],messaging;
function message(t){clearTimeout(messaging);$('#notice').textContent=t;messaging=setTimeout(()=>$('#notice').textContent='',2900)}
let savedSeries={};
const comparingModels=()=>page==='forecasts'&&s.compare==='models';
function route(){
 const [path,params]=location.hash.slice(1).split('?');
 if(path==='main'&&view){remember();$('#main').focus();return}
 page=Object.hasOwn(pages,path)?path:'forecasts';
 s=Object.fromEntries([...new URLSearchParams(params)].filter(([k,v])=>/^[a-z]+$/.test(k)&&v.length<500));
 savedSeries={};
 if(path==='models')s.compare='models'; // Existing model links now open the same explorer.
 if(!comparingModels())delete s.compare;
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
const citation=`<article class="card methods">
 <p>Puzzello, Daniela, and Ali Zarifhonarvar. 2026. “Simulating Firms’ Inflation Expectations with a Multi-Agent AI Framework.” <em>Working paper.</em></p>
 <a href="https://github.com/alizarif/sofie-explorer/tree/main/replication" target="_blank" rel="noopener noreferrer">Replication data and code on GitHub <span aria-hidden="true">↗</span></a>
</article>`;
function headers(){
 const [,title,desc]=pages[page];
 document.title=title+' · SoFIE Explorer';
 const modelsOn=comparingModels();
 const compare=`<div class="segments compare" role="group" aria-label="Compare forecasts">
   <button data-act="compare" data-value="respondents" class="${modelsOn?'':'on'}" aria-pressed="${!modelsOn}">Compare respondents</button>
   <button data-act="compare" data-value="models" class="${modelsOn?'on':''}" aria-pressed="${modelsOn}">Compare models</button>
 </div>`;
 return `<header><div><h1>${title}</h1>${desc?`<p class="desc">${desc}</p>`:''}</div>${page==='forecasts'?compare:''}</header>`;
}
function legend(){
 return `<div class="legend">${view.series.map(a=>`<button class="leg" data-act="toggle" data-value="${esc(a.id)}" ${view.series.length===1?'disabled style="opacity:1;cursor:default"':''} title="Hide series"><svg width="22" height="10"><path d="M1 5h20" stroke="${a.color}" stroke-width="2.8" ${a.dash?'stroke-dasharray="5 3"':''}/>${a.dash?'':`<circle cx="11" cy="5" r="3.3" fill="${a.color}"/>`}</svg>${esc(a.name)}</button>`).join('')}
 <div class="pop"><button class="add" data-act="series" aria-haspopup="true" aria-expanded="${menu==='series'}">${ico('plus',14)} Series</button>
 ${menu==='series'?`<div class="menu seriesmenu"><h3>Displayed series</h3>${['CEO','CFO','CMO','COO'].every(id=>view.candidates.some(a=>a.id===id))?'<button data-act="preset" data-value="CEO|CFO|CMO|COO">Compare four executives</button>':''}${comparingModels()?'<button data-act="preset" data-value="gpt-4o-mini|gpt-4o-mini-repeat|gpt-4o-mini-titles">Compare GPT-4o mini runs</button>':''}${view.candidates.map(a=>`<label class="check"><input type="checkbox" data-series="${esc(a.id)}" ${view.series.some(v=>a.id===v.id)?'checked':''}>${esc(a.name)}</label>`).join('')}<button data-act="done">Done</button></div>`:''}</div>
 ${view.canBand?`<label class="switch"><input type="checkbox" id="band" ${view.band?'checked':''}>±1 SD bands</label>`:''}</div>`;
}
function cards(){
 return `<div class="metrics">${view.metrics.map(([k,v,h,a,c])=>`<div class="stat"><div class="top">${c?`<span class="dot" style="--c:${c}"></span>`:''}${esc(k)}</div><div class="row"><div class="value">${esc(v).replace(/( pp|%|×)$/,'<small>$1</small>')}</div>${a?spark(a,c):''}</div><p>${esc(h)}</p></div>`).join('')}</div>`
}
function draw(){
 document.querySelectorAll('#nav a').forEach(a=>{let active=a.hash==='#'+page;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const isTable=page==='tables',about=page==='methods';
 if(isTable){
   if(!Object.hasOwn(DATA.tables,s.table))s.table='1';
   view={fields:[['table','Select a table',Object.entries(DATA.tables).map(([k,v])=>[k,'Table '+k+'  ·  '+v.title])]],table:DATA.tables[s.table],title:DATA.tables[s.table].title};
   const {headers,rows}=view.table;
   if(sort>=headers.length)sort=-1;
   const opts=headers.flatMap((h,i)=>rows.some(row=>number(row[i]))?[[String(i),h]]:[]);
   if(!opts.some(([k])=>k===s.metric))s.metric='';
   if(opts.length)view.fields.push(['metric','Plot a column',[['','Table only'],...opts]]);
 }else if(!about){
   view=timeView(page,s);
   if(view.labelsAll){s.tab=tab;if(!s.start)delete s.start}
 }
 let out=headers();
 if(about)out+=citation;
 else{
  out+=`<div class="filters">${view.fields.map(picker).join('')}${view.labelsAll?period():''}${btn('reset','history','Reset filters','square reset')}</div>`;
  if(isTable&&s.metric)out+='<div id="tableplot"></div>';
  if(!isTable){
   out+=cards()+`<section class="card plotcard ${big?'big':''}"><div class="cardhead"><h2>${esc(view.title)}</h2><div class="tool">
   ${view.how&&Object.keys(view.how).length>1?`<div class="segments">${Object.entries(view.how).map(([k,v])=>`<button data-act="mode" data-value="${k}" class="${s.mode===k?'on':''}" aria-pressed="${s.mode===k}">${v}</button>`).join('')}</div>`:''}
   ${btn('big',big?'close':'expand',big?'Close chart':'Expand chart')}</div></div>${legend()}<div id="plot"></div>
   <div class="note">${ico('info',15)}<div>${esc(view.note)} <a href="#tables?table=${view.paper}">Table ${view.paper} ↗</a></div></div></section>`
  }
  out+=`<section class="card"><div class="tabletop">${view.summary?`<div class="tabs"><button class="${tab==='summary'?'on':''}" data-act="summary">Series summary</button><button class="${tab==='quarterly'?'on':''}" data-act="quarterly">Wave data</button></div>`:`<h2>${isTable?'Table '+esc(s.table)+' · '+esc(view.title):'Comparison data'}</h2>`}<div class="search">${ico('search',15)}<input type="search" aria-label="Filter table rows" placeholder="Filter rows…" value="${esc(query)}"></div></div><div id="grid"></div></section>`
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
 $('#tableplot').innerHTML=`<section class="card plotcard"><div class="cardhead"><h2>${esc(view.title)}</h2></div><div id="plot"></div><div class="note">${ico('info',15)} Plots numeric entries on this page. Filter or sort the table to change the rows shown.</div></section>`;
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
function switchComparison(next){
 const current=comparingModels()?'models':'respondents';
 if(next===current)return;
 savedSeries[current]=s.series;
 if(next==='models'){
   const first=view.series.find(a=>roles.includes(a.id));
   if(first)s.focus=first.id;
   s.compare='models';
 }else{
   s.model=view.series.find(a=>Object.hasOwn(models,a.id))?.id||'gpt-4o-mini';
   delete s.compare;
 }
 // Remember custom lines in each view when the user switches back.
 if(savedSeries[next])s.series=savedSeries[next];else delete s.series;
 changed();
 document.querySelector('[data-act="compare"][aria-pressed="true"]').focus({preventScroll:true});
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
     if(k==='question'||k==='phase'||k==='focus'&&page==='cutoffs'){delete s.start;delete s.end}
     if(page==='forecasts'&&k==='model')delete savedSeries.models;
     if(page==='forecasts'&&k==='focus')delete savedSeries.respondents;
     if(k==='model'&&t.value.startsWith('trial-'))s.sample='All';
     if(page!=='forecasts'&&['model','focus','question'].includes(k))delete s.series;
     if(page!=='forecasts'&&(k==='question'||k==='focus'))delete s.mode;
   }
 }else if(t.id==='band')s.band=t.checked?'1':'0';
 else if(t.dataset.series)toggle(t.dataset.series);
 else return;
 changed();
});
document.addEventListener('input',e=>{if(e.target.type==='search'){query=e.target.value;pg=0;if(query)s.search=query;else delete s.search;remember();drawTable()}});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]'),a=el?.dataset.act,v=el?.dataset.value;
 if(!e.target.closest('.pop')||a==='done')closeMenu();
 if(e.target.closest('a')){document.body.classList.remove('open');if(e.target.closest('a').hash===location.hash)route();return}
 if(!a)return;
 if(a==='nav'){document.body.classList.toggle('open');return}
 if(['series','period'].includes(a)){menu=menu===a?'':a;draw();return}
 closeMenu();
 if(a==='compare'){switchComparison(v);return}
 if(a==='sort'){dir=sort===+v?-dir:1;sort=+v;pg=0;drawTable();remember();return}
 if(['prev','next'].includes(a)){pg+=a==='prev'?-1:1;drawTable();remember();return}
 if(a==='big'){big=!big;draw();return}
 if(a==='done')return;
 if(a==='preset')s.series=v;
 if(a==='reset'){s=comparingModels()?{compare:'models'}:{};savedSeries={};tab='summary'}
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
