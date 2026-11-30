import{$e}from"./site-1389mmzc.js";import{w}from"./site-mzbp81g1.js";class E0 extends $e{constructor(t){super(t);this.config=t,this.executionFunction=this.registerDataInput("function",w),this.value=this.registerDataInput("value",w),this.result=this.registerDataOutput("result",w)}_updateOutputs(t){let e=this.executionFunction.getValue(t),u=this.value.getValue(t);if(e)this.result.setValue(e(u,t),t)}getClassName(){return"FlowGraphCodeExecutionBlock"}}
export{E0};

//# debugId=58BA83AE0855D35464756E2164756E21
//# sourceMappingURL=site-m05d0xrv.js.map
