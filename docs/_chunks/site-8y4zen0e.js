import{it}from"./site-1389mmzc.js";import{Ye,qt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class zg extends it{constructor(t={}){super(t);this.config=t,this.config.startIndex=t.startIndex??new Ye(0),this.reset=this._registerSignalInput("reset"),this.maxExecutions=this.registerDataInput("maxExecutions",qt),this.executionCount=this.registerDataOutput("executionCount",qt,new Ye(0))}_execute(t,i){if(i===this.reset)this.executionCount.setValue(this.config.startIndex,t);else{let e=this.executionCount.getValue(t);if(e.value<this.maxExecutions.getValue(t).value)this.executionCount.setValue(new Ye(e.value+1),t),this.out._activateSignal(t)}}getClassName(){return"FlowGraphDoNBlock"}}var r=!1;function Gg(){if(r)return;r=!0,o("FlowGraphDoNBlock",zg)}Gg();
export{zg,Gg};

//# debugId=0B9F3A7D48F21BB364756E2164756E21
//# sourceMappingURL=site-8y4zen0e.js.map
