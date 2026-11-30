import{$e}from"./site-1389mmzc.js";import{w,ct}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Eg extends $e{constructor(t){super(t);this.condition=this.registerDataInput("condition",ct),this.onTrue=this.registerDataInput("onTrue",w),this.onFalse=this.registerDataInput("onFalse",w),this.output=this.registerDataOutput("output",w)}_updateOutputs(t){let i=this.condition.getValue(t);this.output.setValue(i?this.onTrue.getValue(t):this.onFalse.getValue(t),t)}getClassName(){return"FlowGraphConditionalBlock"}}var e=!1;function Rg(){if(e)return;e=!0,o("FlowGraphConditionalBlock",Eg)}Rg();
export{Eg,Rg};

//# debugId=FC311293AB038AB964756E2164756E21
//# sourceMappingURL=site-emdwcgc4.js.map
