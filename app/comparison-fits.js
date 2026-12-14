/* Time-domain fits on the selected observations. Internal time unit is seconds. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./rc-analysis'));
 else root.ComparisonFits=factory(root.RCAnalysis);
})(typeof globalThis!=='undefined'?globalThis:this,function(RC){
 'use strict';
 function solve(matrix,vector){
  const n=vector.length,rows=matrix.map((row,i)=>[...row,vector[i]]);
  for(let i=0;i<n;i++){
   let pivot=i;
   for(let j=i+1;j<n;j++)if(Math.abs(rows[j][i])>Math.abs(rows[pivot][i]))pivot=j;
   if(!Number.isFinite(rows[pivot][i])||Math.abs(rows[pivot][i])<1e-13)return null;
   [rows[i],rows[pivot]]=[rows[pivot],rows[i]];
   const divisor=rows[i][i];for(let k=i;k<=n;k++)rows[i][k]/=divisor;
   for(let j=0;j<n;j++)if(j!==i){
    const factor=rows[j][i];for(let k=i;k<=n;k++)rows[j][k]-=factor*rows[i][k];
   }
  }
  return rows.map(row=>row[n]);
 }
 function normal(rows,terms){
  const matrix=Array.from({length:terms},()=>Array(terms).fill(0)),vector=Array(terms).fill(0);
  for(const [w,y,basis] of rows){
   for(let j=0;j<terms;j++){
    const scale=w*basis[j];vector[j]+=scale*y;
    for(let k=0;k<=j;k++)matrix[j][k]+=scale*basis[k];
   }
  }
  for(let j=0;j<terms;j++)for(let k=0;k<j;k++)matrix[k][j]=matrix[j][k];
  return {matrix,vector};
 }
 function damped(points,independent){
  const count=points.length;
  if(count<10)throw Error('Il fit smorzato richiede almeno 10 punti nell’intervallo.');
  const from=points[0].x,to=points.at(-1).x,span=to-from;
  const [min,max]=points.reduce(([lo,hi],p)=>[Math.min(lo,p.y),Math.max(hi,p.y)],[Infinity,-Infinity]);
  if(!(span>0&&max-min>1e-12*Math.max(Math.abs(min),Math.abs(max),1)))throw Error('L’oscillazione non è identificabile nell’intervallo scelto.');
  const weighted=points.every(p=>p.sigma>0);
  const minSigma=weighted?points.reduce((lo,p)=>Math.min(lo,p.sigma),Infinity):1;
  const data=points.map(p=>({t:(p.x-from)/span,y:p.y,w:weighted?(minSigma/p.sigma)**2:1}));
  const gaps=data.slice(1).map((p,i)=>p.t-data[i].t).filter(gap=>gap>0).sort((a,b)=>a-b);
  const upper=Math.min(40,.25/gaps[Math.floor(gaps.length/2)]),lower=.6;
  if(!(upper>lower))throw Error('Campionamento insufficiente per stimare la frequenza.');
  const basis=(t,beta,cycles)=>{
   const e=Math.exp(-beta*t),angle=2*Math.PI*cycles*t;
   return [1,e*Math.cos(angle),e*Math.sin(angle)];
  };
  function profile(rows,cycles,beta){
   const design=rows.map(({t,y,w})=>[w,y,basis(t,beta,cycles)]);
   const {matrix,vector}=normal(design,3),coefficients=solve(matrix,vector);
   if(!coefficients)return {cost:Infinity,cycles,beta};
   const cost=design.reduce((sum,[w,y,b])=>sum+w*(y-b.reduce((value,v,i)=>value+v*coefficients[i],0))**2,0);
   return {cycles,beta,coefficients,cost};
  }
  const stride=Math.ceil(count/400),coarse=data.filter((_,i)=>i%stride===0||i===count-1);
  const candidates=[];
  for(let cycles=lower;cycles<=upper;cycles+=.2)
   for(const beta of [.05,.25,.7,1.5,3,6,12,24])candidates.push(profile(coarse,cycles,beta));
  candidates.sort((a,b)=>a.cost-b.cost);
  function refine(rows,seed,steps){
   let best=profile(rows,seed.cycles,seed.beta),df=.16,db=.35;
   for(let i=0;i<steps&&Math.max(df,db)>1e-6;i++){
    let next=best;
    for(const a of [-1,0,1])for(const b of [-1,0,1])if(a||b){
     const cycles=Math.max(lower,Math.min(upper,best.cycles+a*df)),beta=Math.max(.015,Math.min(32,best.beta*Math.exp(b*db)));
     const trial=profile(rows,cycles,beta);if(trial.cost<next.cost)next=trial;
    }
    if(next===best){df*=.6;db*=.6;}else best=next;
   }
   return best;
  }
  const seeds=candidates.slice(0,5).map(seed=>refine(coarse,seed,45)).sort((a,b)=>a.cost-b.cost);
  const best=refine(data,seeds[0],95),{coefficients,cycles,beta}=best;
  if(!coefficients||beta<=.0151||beta>=31.99||cycles<=lower+1e-5||cycles>=upper-1e-5)
   throw Error('Smorzamento o frequenza al limite del fit. Scegli un intervallo con più oscillazioni visibili.');
  const [offset,a,b]=coefficients,tau=span/beta,frequency=cycles/span;
  const predict=x=>basis((x-from)/span,beta,cycles).reduce((sum,value,i)=>sum+value*coefficients[i],0);
  const rms=Math.sqrt(points.reduce((sum,p)=>sum+(p.y-predict(p.x))**2,0)/count);
  let uTau=null,uFrequency=null,uOffset=null;
  if(weighted&&independent){
   const jacobian=data.map(({t,y,w})=>{
    const [,c,s]=basis(t,beta,cycles);
    return [w,y,[1,c,s,-t*(a*c+b*s),2*Math.PI*t*(-a*s+b*c)]];
   });
   const {matrix}=normal(jacobian,5),scales=matrix.map((row,i)=>Math.sqrt(row[i]));
   const scaled=matrix.map((row,i)=>row.map((v,j)=>v/(scales[i]*scales[j])));
   const std=i=>{
    const column=solve(scaled,scales.map((_,j)=>i===j?1:0));
    return column?.[i]>0?minSigma*Math.sqrt(column[i])/scales[i]:null;
   };
   const uBeta=std(3),uCycles=std(4);
   uTau=uBeta===null?null:span*uBeta/beta**2;uFrequency=uCycles===null?null:uCycles/span;uOffset=std(0);
  }
  return {kind:'damped',from,to,count,weighted,rms,df:count-5,predict,coefficients,
   chi2:weighted&&independent?best.cost/minSigma**2:null,tau,frequency,offset,uTau,uFrequency,uOffset,
   warnings:rms>.05*(max-min)?['Scarti rilevanti rispetto all’ampiezza. Verifica l’intervallo e il modello.']:[]};
 }
 function transient(points,{kind,from,to,independent}){
  const selected=points.filter(p=>p.x>=from&&p.x<=to);
  if(kind==='damped')return damped(selected,independent);
  const weighted=selected.every(p=>p.sigma>0);
  const fit=RC.fit(weighted?selected:selected.map(({x,y})=>({x,y})),{finalMode:'fit'});
  return {...fit,kind:'exponential',weighted,chi2:independent?fit.chi2:null,
   uTau:independent?fit.uTau:null,uA:independent?fit.uA:null,uFinal:independent?fit.uFinal:null};
 }
 function evaluate(fit,x){
  if(fit.kind==='exponential')return fit.finalValue+fit.a*Math.exp(-(x-fit.t0)/fit.tau);
  const t=x-fit.from,[offset,a,b]=fit.coefficients,angle=2*Math.PI*fit.frequency*t;
  return offset+Math.exp(-t/fit.tau)*(a*Math.cos(angle)+b*Math.sin(angle));
 }
 function savedOptions(run,scale){
  const fields=run?.presentation?.fields;
  if(!fields?.['data-cmp-fit'])return null;
  const bound=(name,otherwise)=>{
   const text=fields['data-cmp-fit-'+name]?.trim();
   return text?RC.number(text,text.includes(',')?',':'.')*scale:otherwise;
  };
  const from=bound('min',-Infinity),to=bound('max',Infinity);
  if(!(to>from))throw Error('Intervallo del fit non valido.');
  return {kind:fields['data-cmp-fit-kind']||'exponential',from,to,independent:run.format.independent};
 }
 return {transient,evaluate,savedOptions};
});
