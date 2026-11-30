import{$e}from"./site-1389mmzc.js";import{w,Fr}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Rm extends $e{constructor(t){super(t);this.functionName=this.registerDataInput("functionName",Fr),this.object=this.registerDataInput("object",w),this.context=this.registerDataInput("context",w,null),this.output=this.registerDataOutput("output",w)}_updateOutputs(t){let r=this.functionName.getValue(t),i=this.object.getValue(t),s=this.context.getValue(t);if(i&&r){let e=i[r];if(e&&typeof e==="function")this.output.setValue(e.bind(s),t)}}getClassName(){return"FlowGraphFunctionReference"}}var n=!1;function Im(){if(n)return;n=!0,o("FlowGraphFunctionReference",Rm)}Im();
export{Rm,Im};

//# debugId=5C9EC3E1AF79296764756E2164756E21
//# sourceMappingURL=site-bnbz6peh.js.map
