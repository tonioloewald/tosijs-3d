import{$e}from"./site-1389mmzc.js";import{w}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Um extends $e{constructor(e){super(e);this.config=e,this.value=this.registerDataOutput("value",w,e.initialValue)}_updateOutputs(e){let r=this.config.variable;if(e.hasVariable(r))this.value.setValue(e.getVariable(r),e)}serialize(e){super.serialize(e),e.config.variable=this.config.variable}getClassName(){return"FlowGraphGetVariableBlock"}}var a=!1;function Wm(){if(a)return;a=!0,o("FlowGraphGetVariableBlock",Um)}Wm();
export{Um,Wm};

//# debugId=7E212EDF263F853364756E2164756E21
//# sourceMappingURL=site-a9k22g89.js.map
