import{Ce}from"./site-dpg3ymfr.js";import{A}from"./site-jx43j13x.js";class XC extends Ce{constructor(t){super(t);this.config=t,this.executionFunction=this.registerDataInput("function",A),this.value=this.registerDataInput("value",A),this.result=this.registerDataOutput("result",A)}_updateOutputs(t){let e=this.executionFunction.getValue(t),u=this.value.getValue(t);if(e)this.result.setValue(e(u,t),t)}getClassName(){return"FlowGraphCodeExecutionBlock"}}
export{XC};

//# debugId=C833B5426B09012764756E2164756E21
//# sourceMappingURL=site-dzd04gpt.js.map
