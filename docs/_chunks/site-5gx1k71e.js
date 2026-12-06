import{Je}from"./site-cp2vp2rv.js";import{xi}from"./site-tespse1k.js";import{ve}from"./site-732nfzzr.js";import{o}from"./site-baf63hrx.js";class Wx extends Je{constructor(t={}){super(t);this.config=t,this.config.startIndex=t.startIndex??new ve(0),this.reset=this._registerSignalInput("reset"),this.maxExecutions=this.registerDataInput("maxExecutions",xi),this.executionCount=this.registerDataOutput("executionCount",xi,new ve(0))}_execute(t,s){if(s===this.reset)this.executionCount.setValue(this.config.startIndex,t);else{let e=this.executionCount.getValue(t);if(e.value<this.maxExecutions.getValue(t).value)this.executionCount.setValue(new ve(e.value+1),t),this.out._activateSignal(t)}}getClassName(){return"FlowGraphDoNBlock"}}var i=!1;function Hx(){if(i)return;i=!0,o("FlowGraphDoNBlock",Wx)}
export{Wx,Hx};

//# debugId=19AD43317971E76064756E2164756E21
//# sourceMappingURL=site-5gx1k71e.js.map
