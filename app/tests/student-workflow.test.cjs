const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');

const source=fs.readFileSync(path.join(__dirname,'../workbench-flow.js'),'utf8');
function harness(free=false){
  const calls=[],state={breadboard:true,valid:true};
  const nav={querySelectorAll:()=>[],addEventListener(){}};
  const document={
    querySelector:selector=>selector==='.workbench-flow'?nav:null,
    querySelectorAll:()=>[],getElementById:()=>({}),createElement:()=>({}),
    addEventListener(){},dispatchEvent(){},body:{}
  };
  const window={
    WorkbenchTools:{measurements:()=>[]},LabFiles:{},
    BreadboardWorkbench:{isActive:()=>state.breadboard,setMode:value=>{state.breadboard=value;calls.push('mode');}},
    GuidedLab:{
      snapshot:()=>state.valid?'{}':null,document:()=>({}),
      focusPanel:panel=>calls.push(panel),setWorkspaceView:view=>calls.push(view),
      run:()=>{if(!state.valid)return false;calls.push('run');return true;}
    },
    circuitEditor:{
      active:free,doc:{},readFields:()=>state.valid,run:()=>calls.push('run'),
      setWorkspaceView:view=>calls.push(view),showProperties(){},renderInspector(){calls.push(this.panel);}
    }
  };
  vm.runInNewContext(source,{window,document,Event:class{},MutationObserver:class{observe(){}}});
  return{flow:window.LabWorkflow,calls,state,window};
}

test('workflow preserves breadboard when constructing and distinguishes simulation setup from execution',()=>{
  for(const free of [false,true]){
    const {flow,calls,state}=harness(free);
    assert.equal(flow.go(0),true);
    assert.equal(state.breadboard,true);
    assert.deepEqual(calls,[]);
    assert.equal(flow.go(1),true);
    assert.equal(state.breadboard,false);
    assert.deepEqual(calls,free?['mode','plot','analysis']:['mode','analysis','plot']);
    assert.equal(flow.execute(),true);
    assert.equal(calls.at(-1),'run');
  }
});

test('invalid drafts block navigation and execution without losing the active workspace',()=>{
  const {flow,calls,state}=harness(true);state.valid=false;
  assert.equal(flow.go(1),false);
  assert.equal(flow.execute(),false);
  assert.deepEqual(calls,[]);
  assert.equal(state.breadboard,true);
});

test('an invalid breadboard draft blocks workflow and explicit execution',()=>{
  const {flow,calls,state,window}=harness();window.BreadboardWorkbench.prepare=()=>false;
  assert.equal(flow.go(1),false);
  assert.equal(flow.execute(),false);
  assert.deepEqual(calls,[]);
  assert.equal(state.breadboard,true);
});
