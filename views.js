/* Aggregate time series and matched-wave statistics. */
const qs={Q1:'12-month CPI forecast',Q2A:'Perceived Fed target',Q2B:'Past 12-month CPI',Q2C:'5-year CPI forecast',Q2D:'Probability CPI exceeds 5%'};
const retroqs={'Q2C.1':'Optimal inflation','Q2D.1':'Probability CPI below 1%','Q3AC.1':'Own-price growth','Q3AC.2':'Unit cost growth','Q3B.1':'Employment growth','Q3B.2':'Wage growth','Q3B.3':'R&D spending','Q3D':'Real GDP growth','Q2A.1':'Confidence in the Fed','Q3D.1':'Sector uncertainty'};
const models={'gpt-4o-mini':'GPT-4o mini','gpt-4o-mini-repeat':'GPT-4o mini · repeat','gpt-4o-mini-titles':'GPT-4o mini · titles only','gpt-6-luna':'GPT-6 Luna','claude-haiku-5.5':'Claude Haiku 5.5','gemini-3.5-flash-lite':'Gemini 3.5 Flash Lite','deepseek-v4.1-flash-1017':'DeepSeek V4.1 Flash','qwen3.7-flash':'Qwen3.7 Flash','pool-mean':'Six models · mean','pool-median':'Six models · median','trial-mean':'Ten trials · mean','trial-median':'Ten trials · median'};
const mems={original:'Original experiment',pool:'All eight models · 400 firms',six:'Original six · 300 firms'};
const mlabels={'llama-4-scout':'Llama 4 Scout','qwen3-235b-a22b-2507':'Qwen3 235B','gpt-6.1-sol':'GPT-6.1 Sol'};
const unique=a=>[...new Set(a)];
for(const key of unique(DATA.memory.map(a=>a[1])))if(!(key in mems)){
  const id=key.split('/')[1];mems[key]=models[id]||mlabels[id]||key;
}
const names={Executive:'Executive mean',Disagreement:'Within-board SD',survey:'SoFIE',sce:'SCE median',spf:'SPF mean',cpi:'Realized CPI',E0:'E0 · No history',E1:'E1 · Own history',E2:'E2 · SoFIE means',E3:'E3 · SoFIE means + SD',E3p:'E3′ · Explicit SD focus',E4:'E4 · Both histories',base:'GPT-4o mini Generic',...models};
const palette=['#225bd5','#d47427','#08837a','#8355bc','#bd395c','#49729d','#bd8a13','#267eaa','#a34e8b','#60833b','#53637d','#827143','#127791','#b34626','#4a55b6'];
const fixed={Chairman:palette[0],survey:palette[1],Generic:palette[2],Executive:palette[3],CEO:'#3278bd',CFO:'#8253b4',CMO:'#0d9488',COO:'#c0392b',E0:'#526780',E1:'#c0392b',E2:'#215bc6',E3:'#20899c',E3p:'#528846',E4:'#8253b4',cpi:'#788633',spf:'#b74780',sce:'#715da1',base:'#807296'};
const roles=['Chairman','Generic','CEO','CFO','CMO','COO','Executive'];
const topics=['CPI dynamics','Supply and input costs','Fed policy and rates','Pandemic and demand','Executive consensus','Moderation and outlook'];
const overall={'mean':'Mean','sd':'Cross-firm SD','gap':'Gap vs. SoFIE'};
const asOpts=a=>a.map(v=>[v,names[v]||v]);
const percent=(v,unit='%',k=2)=>number(v)?fmt(v,k)+(unit==='%'?'%':unit?' '+unit:''):'—';
const signed=(v,k=2)=>number(v)?(v>=.5*10**-k?'+':'')+fmt(v,k):'—';
function statsFor(s,ref){
 const indices=s.values.map((v,i)=>number(v)&&number(ref?.values[i])?i:-1).filter(i=>i>=0);
 const a=indices.map(i=>s.values[i]),b=indices.map(i=>ref.values[i]),err=a.map((v,i)=>v-b[i]);
 const ma=avg(a),mb=avg(b),ss=a=>a.reduce((z,x)=>z+x*x,0);
 const da=a.map(v=>v-ma),db=b.map(v=>v-mb),den=Math.sqrt(ss(da)*ss(db));
 return {n:indices.length,ma,mb,err,bias:avg(err),rmse:err.length?Math.sqrt(ss(err)/err.length):null,mae:avg(err.map(Math.abs)),corr:den>1e-10&&a.length>=3?da.reduce((z,x,i)=>z+x*db[i],0)/den:null};
}
function timeView(page,s){
 let fields=[], rows=[], options=[], defaults=[],target,how=overall, note='',paper='1', unit='%',title, categorical=false;
 const choose=(key,label,opts)=>{
   const a=Array.isArray(opts)?opts:Object.entries(opts);
   if(!a.some(([k])=>k===s[key]))s[key]=a[0][0];
   fields.push([key,label,a]);return s[key];
 };
 const push=(id,w,n,v,sd=null,after=null)=>{if(number(v))rows.push({id,w,n,v,sd,after})};
 let question=page==='cutoffs'?'Q1':choose('question','Survey question',page==='retro'?retroqs:qs);
 const refRows=DATA.studies.ref.filter(r=>r[0]===question);
 const benchmark=()=>refRows.forEach(([,w,m,d])=>push('survey',w,null,m,d));
 const simple=page==='forecasts'||page==='memory';
 if(simple){
   const memory=page==='memory',multi=page==='forecasts'&&s.compare==='models';
   let source=memory?DATA.memory:DATA.boards;
   let model=multi?'':choose('model',memory?'Experiment sample':'Model',memory?mems:models);
   let trial=model.startsWith('trial-');
   let focus=multi?choose('focus','Respondent',asOpts([...roles,'Disagreement'])):'';
   const samples=Object.fromEntries(['All','small','medium','large',...unique(DATA.boards.map(x=>x[2])).filter(v=>/^[A-Z]/.test(v)&&v!=='All')].map(v=>[v,({All:'All firms',small:'Small firms',medium:'Medium firms',large:'Large firms'})[v]||v]));
   const sample=trial||memory?'All':choose('sample','Firm sample',samples);
   for(const [q,m,g,w,r,n,v,d] of source){
     if(q===question&&sample===g&&(multi?focus===r:model===m))push(multi?m:r,w,n,v,d);
   }
   const within=focus==='Disagreement';
   if(!within)benchmark();
   if(memory){
     options=['E0','E1','E2','E3','E3p','E4','survey'];
     defaults=['E0','E1','E2','E4','survey'];paper=model==='original'?'5':'A14';
     note=model==='original'?'E0 uses the original 300 firms. Other experiments use 97 firms. E4 is available for Q1 only.':'The extension uses 50 Generic respondents per model. The pooled SD includes variation within and across models.';
     note+=' Accuracy here compares wave means. Table 5 pools individual errors.';
   }else if(multi){
     options=[...Object.keys(models),'survey'];
     defaults=['gpt-4o-mini','gpt-6-luna','claude-haiku-5.5','pool-mean','survey'];
     if(s.model&&options.includes(s.model))defaults=unique([s.model,...defaults]);
     paper='A41';note='The six-model pools combine responses for each firm and role before averaging across firms. They exclude the repeat and titles-only runs.';
     if(within){how={mean:'Mean role SD'};unit='pp';note='Each point averages the SD across four executives within a firm. No survey counterpart is available.'}
   }else{
     options=['Chairman','survey','Generic','Executive','CEO','CFO','CMO','COO'];
     if(question==='Q1'){
       refRows.forEach(([,w,,,sce,spf,cpi])=>{push('sce',w,null,sce);push('spf',w,null,spf);push('cpi',w,null,cpi)});
       options.push('sce','spf','cpi');
     }
     if(question==='Q2B'){refRows.forEach(r=>push('cpi',r[1],null,r[7]));options.push('cpi')}
     defaults=[roles.includes(s.focus)?s.focus:'Chairman','survey'];
     if(trial){note='Ten trials are summarized within each firm. The median uses the nearest submitted forecast. Rotating questions include the Chairman only.';paper='A37'}
     else if(model.startsWith('pool-')){note='Each respondent’s six forecasts are pooled within the firm before computing wave means and SDs. The two GPT-4o mini replications are excluded.';paper='A41'}
     else if(model.endsWith('-titles')||model.endsWith('-repeat')){note='The repeat retains the original prompts. Titles only removes role-specific perspective descriptions.';paper='A38'}
     else{note='SoFIE reports the Cleveland Fed’s survey of U.S. firms. The Chairman synthesizes four executive forecasts.';if(model!=='gpt-4o-mini')paper='A41'}
   }
   if(!within&&sample!=='All')note+=' Only the simulated series is filtered by firm type. SoFIE remains national.';
   if(!memory&&sample==='All'&&!trial)note+=' Each run covers 300 firms per wave, subject to missing answers.';
   options=options.filter(id=>rows.some(r=>r.id===id));
   title=within?'Disagreement within firms':qs[question];
 }else if(page==='retro'){
   const data=DATA.studies.retro.filter(r=>r[0]===question);
   categorical=data[0].length===9;
   const recorded=new Set();
   for(const [,w,m,n,v,d,sv,sd] of data){push(m,w,n,v,d);if(!recorded.has(w))push('survey',w,null,sv,sd);recorded.add(w)}
   defaults=options=['GPT-4o mini','GPT-6.1 Sol','survey'];paper='A5';
   how=categorical?{mean:'Share',gap:'Gap vs. SoFIE'}:overall;
   title=categorical?'Share answering “'+data[0][8]+'”':retroqs[question];
   note='Earlier waves are retrospective simulations. SoFIE appears only where observed. Accuracy uses overlapping waves only. '+(categorical?'Shares refer to the most frequent SoFIE response.':question==='Q2D.1'?'All 300 probability responses are retained.':'Each continuous series excludes 5% from each tail within model and wave.');
 }else if(page==='cutoffs'){
   const model=choose('focus','Model',asOpts(['GPT-5.1','GPT-5.4','Claude Sonnet 4.5','Gemini 2.5 Flash','Gemini 2.5 Flash Lite']));
   const period=choose('phase','Cutoff period',model.endsWith('Lite')?{post:'After cutoff'}:{all:'All waves',post:'After cutoff',pre:'Before cutoff'});
   const cutoff={'GPT-5.1':'September 2024','GPT-5.4':'August 2025','Claude Sonnet 4.5':'July 2025'}[model]||'January 2025';
   for(const [m,w,n,v,d,after,sv,b,cpi] of DATA.studies.cutoffs){
     if(m!==model||period!=='all'&&after!==(period==='post'))continue;
     push(m,w,n,v,d,after);push('survey',w,null,sv);push('base',w,300,b);push('cpi',w,null,cpi)
   }
   defaults=options=[model,'survey','base','cpi'];how={mean:'Mean',gap:'Gap vs. SoFIE'};title='12-month CPI forecast';paper='A26';
   note='Open markers indicate survey month-ends after '+cutoff+'. Each model uses 97 firms. Flash Lite is a separate three-wave extension. Table A26 pools firm-level errors.';
 }else if(page==='narratives'){
   const run=choose('run','Prompt configuration',{original:'Original',repeat:'Full repeat',titles:'Titles only'});
   const key=choose('score','Narrative measure',['Sentiment','Uncertainty','Confidence','Causal complexity',...topics].map((s,i)=>[String(i),s]));
   const idx=+key;
   for(const row of DATA.studies.narratives)if(row[0]===run&&row[1]===question)push(row[3],row[2],row[4],row[5+idx]);
   unit=idx<4?'':'%';title=fields.at(-1)[2][idx][1]+(idx>=4?' · share of explanations':'');
   options=roles.slice(0,6);defaults=['CEO','CFO','CMO','COO'];how={mean:idx<4?'Mean score':'Topic share'};paper=idx<4?'A24':'A23';
   note=idx<4?'Scores average the recorded annotations for each role and wave. The paper’s outlying raw scores are preserved.':'Each explanation has one primary topic. The chart reports its share within each role, wave and question.';
 }
 const labelsAll=unique(rows.map(r=>r.w)).sort();
 let start=labelsAll.includes(s.start)?s.start:labelsAll[0],end=labelsAll.includes(s.end)?s.end:labelsAll.at(-1);
 if(start>end)[start,end]=[end,start];s.start=start;s.end=end;
 const labels=labelsAll.filter(w=>w>=start&&w<=end);
 const seriesFor=id=>{
   const m=new Map(rows.filter(r=>r.id===id).map(r=>[r.w,r]));
   const get=k=>labels.map(w=>m.get(w)?.[k]??null);
   return {id,name:names[id]||id,color:fixed[id]||palette[[0,3,4,2,6,7,8,9,10,11,12,13,14][options.indexOf(id)]??5],values:get('v'),sd:get('sd'),counts:get('n'),after:get('after'),dash:id==='survey'};
 };
 const raw=options.map(seriesFor),ref=raw.find(a=>a.id==='survey');
 if(!Object.hasOwn(how,s.mode))s.mode='mean';
 if(ref&&!clean(ref.values).length){how=Object.fromEntries(Object.entries(how).filter(([k])=>k!=='gap'));if(s.mode==='gap')s.mode='mean'}
 const mode=s.mode;
 const candidates=raw.filter(a=>clean(a.values).length).filter(a=>mode==='sd'?clean(a.sd).length:mode==='gap'?a!==ref:true);
 const valid=list=>unique(list).filter(id=>candidates.some(a=>a.id===id));
 let selected=valid((s.series||'').split('|'));if(!selected.length)selected=valid(defaults);
 if(!selected.length)selected=[candidates[0].id];

 if(!selected.some(id=>id!=='survey')&&candidates.length>1)selected.unshift(candidates[0].id);
 s.series=selected.join('|');
 const visible=selected.map(id=>candidates.find(a=>a.id===id));
 const series=visible.map(a=>({...a,values:mode==='sd'?a.sd:mode==='gap'?a.values.map((v,i)=>number(v)&&number(ref.values[i])?v-ref.values[i]:null):a.values}));
 const primary=visible.find(a=>a.id!=='survey')||visible[0], metric=series.find(a=>a.id===primary.id);
 const st=statsFor(primary,ref), N=labels.length;
 const sd=mode==='sd',gap=mode==='gap';if(sd||gap)unit='pp';
 const desc=sd?'Avg. cross-firm SD':gap?'Average gap':unit==='pp'?'Mean disagreement':page==='narratives'?'Average score':'Average forecast';
 let metrics=[];
 const pn=short(primary.name,25),v=metric.values, ave=avg(v),nv=clean(v);

 if(ref){
   const stat=sd?statsFor(metric,{values:ref.sd}):st;
   const count=stat.n+' matched wave'+(stat.n===1?'':'s');
   const b=sd?ref.sd:ref.values;
   metrics=[[pn,percent(ave,unit,sd?3:2),gap?'Mean forecast gap':sd?'Mean cross-firm SD':categorical?'Average response share':'Average forecast',v,primary.color],
     ['SoFIE',percent(avg(b),sd?'pp':'%',sd?3:2),clean(b).length+' observed wave'+(clean(b).length===1?'':'s'),b,fixed.survey],
     [gap?'Mean absolute error':sd?'SD gap':'Mean bias',number(stat.bias)?(gap?fmt(stat.mae):signed(stat.bias))+' pp':'—',count,gap?stat.err.map(Math.abs):stat.err,'#087f75'],
     ['RMSE',percent(stat.rmse,'pp'),sd?'Across wave SDs':'Across wave means',stat.err.map(Math.abs),'#8158bf']];
 }else{
   metrics=[[pn,percent(ave,unit,3),desc,v,primary.color],['Minimum',nv.length?percent(Math.min(...nv),unit,3):'—','Lowest wave'],['Maximum',nv.length?percent(Math.max(...nv),unit,3):'—','Highest wave'],['Survey waves',String(N),start+' – '+end]];
 }
 let summary={headers:ref?['Series','Waves','Mean (%)','Avg. SD (pp)','Bias (pp)','RMSE (pp)','MAE (pp)','Correlation']:['Series','Waves','Average','Minimum','Maximum'],rows:visible.map(a=>{
   const stats=statsFor(a,ref),arr=clean(a.values);
   return ref?[a.name,arr.length,avg(arr),avg(a.sd),...(a===ref?[null,null,null,null]:[stats.bias,stats.rmse,stats.mae,stats.corr])]:[a.name,arr.length,avg(arr),Math.min(...arr),Math.max(...arr)]
 })};
 const quarterly={headers:['Wave',...series.map(a=>a.name+ (unit?' ('+unit+')':''))],rows:labels.map((l,i)=>[l,...series.map(a=>a.values[i])])};
 if(ref&&sd){summary.headers=['Series','Waves','Avg. SD (pp)','SD gap (pp)','SD RMSE (pp)'];summary.rows=visible.map(a=>{let st=statsFor({values:a.sd},{values:ref.sd});return [a.name,clean(a.sd).length,avg(a.sd),a===ref?null:st.bias,a===ref?null:st.rmse]})}
 const canBand=mode==='mean'&&unit==='%'&&series.some(a=>clean(a.sd).length);
 const band=canBand&&s.band==='1';
 if(band)note='Bands show ±1 cross-firm SD where available. '+note;
 if(mode==='gap')note='Gaps equal the displayed forecast minus the national SoFIE mean. '+note;
 if(page==='cutoffs'||page==='retro')note=note.replace('national SoFIE','SoFIE');
 if(page==='retro'&&categorical&&!gap)metrics[0][2]='Mean response share';
 return {fields,metrics,title:gap?'Forecast gap vs. SoFIE':sd?'Cross-firm dispersion':title,unit,labels,labelsAll,series,candidates,defaults,how,canBand,band,summary,quarterly,note,paper,zero:gap||sd,era:simple||page==='narratives',percentBound:categorical||['Q2D','Q2D.1'].includes(question)};
}
