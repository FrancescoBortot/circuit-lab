const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../lab-model');
const {mosFamily,bodeStages}=require('../analysis-extensions');

test('nMOS family uses the selected gate voltage and finds the intersection with the DC load',()=>{
  const p=L.defaults('mos-iv'),levels=[1.5,2.2,3],load={voltage:9,resistance:3300};
  const source=JSON.stringify(p),result=mosFamily(p,levels,load);
  assert.equal(JSON.stringify(p),source);
  assert.equal(result.curves.length,3);
  assert.deepEqual(result.curves.map(c=>c.current.length),levels.map(()=>p.dcPoints));
  for(let i=0;i<levels.length;i++){
    const curve=result.curves[i],overdrive=Math.max(0,levels[i]-p.mosVto);
    const expected=p.mosKp*overdrive**2*(1+p.mosLambda*9)/2;
    assert.ok(Math.abs(curve.gate-levels[i])<1e-10);
    assert.ok(Math.abs(curve.current.at(-1)-expected)<1e-9);
  }
  assert.ok(result.point.x>=.2&&result.point.x<=9);
  assert.ok(Math.abs(result.point.current-(load.voltage-result.point.x)/load.resistance)<1e-11);
  assert.throws(()=>mosFamily(p,[1,1,2]),/distinte/);
});

test('three-stage Bode preserves OUT and the shared requested frequency grid',()=>{
  const p=L.defaults('detector-chain');
  const frequencies=[100,1000,10000],out=L.bode(p,{frequencies});
  const result=bodeStages(p,out);
  assert.deepEqual(result.map(row=>row.x),frequencies);
  for(let i=0;i<result.length;i++){
    const {preDb,prePhase,shaperDb,shaperPhase,...unchanged}=result[i];
    assert.deepEqual(unchanged,out[i]);
    assert.ok([preDb,prePhase,shaperDb,shaperPhase].every(Number.isFinite));
  }
  const gain=1+p.Rgain/p.Ri;
  assert.ok(Math.abs(result[1].db-result[1].shaperDb-20*Math.log10(gain))<.1);
});
