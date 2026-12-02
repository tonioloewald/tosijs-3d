import{Je}from"./site-t2b1v858.js";import{xi}from"./site-7nm6573s.js";import{ve}from"./site-mw57bgeh.js";import{o}from"./site-56zt7q5q.js";class Ux extends Je{constructor(t={}){super(t);this.config=t,this.config.startIndex=t.startIndex??new ve(0),this.reset=this._registerSignalInput("reset"),this.maxExecutions=this.registerDataInput("maxExecutions",xi),this.executionCount=this.registerDataOutput("executionCount",xi,new ve(0))}_execute(t,s){if(s===this.reset)this.executionCount.setValue(this.config.startIndex,t);else{let e=this.executionCount.getValue(t);if(e.value<this.maxExecutions.getValue(t).value)this.executionCount.setValue(new ve(e.value+1),t),this.out._activateSignal(t)}}getClassName(){return"FlowGraphDoNBlock"}}var i=!1;function Wx(){if(i)return;i=!0,o("FlowGraphDoNBlock",Ux)}
export{Ux,Wx};

//# debugId=02316879BC1D49C864756E2164756E21
//# sourceMappingURL=site-jh3zznnb.js.map
