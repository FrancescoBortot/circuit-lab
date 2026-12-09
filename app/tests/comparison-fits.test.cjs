const {test}=require('node:test');
const assert=require('node:assert/strict');
const {transient}=require('../comparison-fits');

test('exponential fit recovers the time constant and signed amplitude from a translated interval',()=>{
 const rows=Array.from({length:90},(_,i)=>{
  const t=i*.00005;
  return {x:t+.002,y:4-3*Math.exp(-t/.00073),sigma:.02};
 });
 const fit=transient(rows,{kind:'exponential',from:.0021,to:.0058,independent:true});
 assert.ok(Math.abs(fit.tau-.00073)<1e-8);
 assert.ok(Math.abs(fit.finalValue-4)<1e-6);
 assert.ok(fit.uTau>0);assert.ok(fit.df>0);
});

test('damped oscillation fit recovers decay, frequency and baseline from irregular observations',()=>{
 const samples=Array.from({length:230},(_,i)=>{
  const t=i*.000019+(i%3)*.000001;
  return {x:t+.013,y:.18+Math.exp(-t/.0013)*(1.2*Math.cos(2*Math.PI*2810*t)-.3*Math.sin(2*Math.PI*2810*t)),sigma:.012};
 });
 const options={kind:'damped',from:.01308,to:.0171,independent:true};
 const fit=transient(samples,options);
 assert.ok(Math.abs(fit.tau-.0013)<.000003,fit.tau);
 assert.ok(Math.abs(fit.frequency-2810)<2,fit.frequency);
 assert.ok(Math.abs(fit.offset-.18)<.0001);
 assert.ok(fit.uTau>0&&fit.uFrequency>0);
 assert.ok(fit.rms<.0002);
 const unqualified=transient(samples,{...options,independent:false});
 assert.equal(unqualified.uTau,null);
 assert.equal(unqualified.chi2,null);
 assert.throws(()=>transient(samples.map(row=>({...row,y:1})),options),/identificabile/);
});
