const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../workbench-flow.js'),'utf8');
function harness(free=false){const calls=[],buttons=[0,1,2,3].map(n=>({dataset:{flowStep:String(n)},setAttribute(k,v){this[k]=v;}})),run={hidden:true},scope={Number,editor:()=>scope.editorValue,nav:{querySelectorAll:()=>buttons},Event:class{},document:{dispatchEvent(){},body:{dataset:{}}},$:()=>run,measureMenu:()=>calls.push('measure'),window:{ProjectPanel:{show:()=>calls.push('export')},BreadboardWorkbench:{isActive:()=>scope.breadboard,setMode:v=>{scope.breadboard=v;calls.push('mode');}},GuidedLab:{snapshot:()=>scope.valid?'{}':null,focusPanel:()=>calls.push('panel'),setWorkspaceView:()=>calls.push('view'),run:()=>{calls.push('run');return true;}}},breadboard:true,valid:true};scope.editorValue={active:free,readFields:()=>scope.valid,run:()=>calls.push('run'),setWorkspaceView:()=>calls.push('view'),showProperties(){},renderInspector(){}};vm.createContext(scope);vm.runInContext(source.slice(source.indexOf(' function go('),source.indexOf(' const run=')),scope);return{scope,calls,buttons,run};}
test('workflow preserves breadboard when constructing and distinguishes simulation setup from execution',()=>{
  for(const free of [false,true]){
    const h=harness(free),s=h.scope;
    assert.equal(s.go(0),true);
    assert.equal(s.breadboard,true);
    assert.deepEqual(h.calls,[]);
    assert.equal(s.go(1),true);
    assert.equal(s.breadboard,false);
    assert.equal(h.calls.includes('run'),false);
    assert.equal(h.run.hidden,false);
    s.execute();
    assert.equal(h.calls.at(-1),'run');
    assert.deepEqual(h.buttons.map(button=>button['aria-current']),['false','true','false','false']);
  }
});
test('invalid drafts block navigation and execution without losing the active workspace',()=>{const h=harness(true);h.scope.valid=false;assert.equal(h.scope.go(1),false);assert.equal(h.scope.execute(),false);assert.deepEqual(h.calls,[]);assert.equal(h.scope.breadboard,true);});

test('an invalid breadboard draft blocks workflow and explicit execution',()=>{const h=harness();h.scope.window.BreadboardWorkbench.prepare=()=>false;assert.equal(h.scope.go(1),false);assert.equal(h.scope.execute(),false);assert.deepEqual(h.calls,[]);assert.equal(h.scope.breadboard,true);});
