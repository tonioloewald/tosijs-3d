import{Ce}from"./site-t2b1v858.js";import{A}from"./site-7nm6573s.js";class HC extends Ce{constructor(t){super(t);this.config=t,this.executionFunction=this.registerDataInput("function",A),this.value=this.registerDataInput("value",A),this.result=this.registerDataOutput("result",A)}_updateOutputs(t){let e=this.executionFunction.getValue(t),u=this.value.getValue(t);if(e)this.result.setValue(e(u,t),t)}getClassName(){return"FlowGraphCodeExecutionBlock"}}
export{HC};

//# debugId=5A9ABDE68617B17D64756E2164756E21
//# sourceMappingURL=site-amb8ja6r.js.map
