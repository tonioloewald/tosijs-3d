import{Ce}from"./site-7g1e6stt.js";import{E}from"./site-5xw92ewf.js";class XC extends Ce{constructor(t){super(t);this.config=t,this.executionFunction=this.registerDataInput("function",E),this.value=this.registerDataInput("value",E),this.result=this.registerDataOutput("result",E)}_updateOutputs(t){let e=this.executionFunction.getValue(t),u=this.value.getValue(t);if(e)this.result.setValue(e(u,t),t)}getClassName(){return"FlowGraphCodeExecutionBlock"}}
export{XC};

//# debugId=62E4312F141E680764756E2164756E21
//# sourceMappingURL=site-7c85jztt.js.map
