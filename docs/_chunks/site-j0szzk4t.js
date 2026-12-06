import{Je}from"./site-dpg3ymfr.js";import{xi}from"./site-jx43j13x.js";import{ve}from"./site-tamcwaf8.js";import{o}from"./site-j0e6vwbt.js";class Hx extends Je{constructor(t={}){super(t);this.config=t,this.config.startIndex=t.startIndex??new ve(0),this.reset=this._registerSignalInput("reset"),this.maxExecutions=this.registerDataInput("maxExecutions",xi),this.executionCount=this.registerDataOutput("executionCount",xi,new ve(0))}_execute(t,s){if(s===this.reset)this.executionCount.setValue(this.config.startIndex,t);else{let e=this.executionCount.getValue(t);if(e.value<this.maxExecutions.getValue(t).value)this.executionCount.setValue(new ve(e.value+1),t),this.out._activateSignal(t)}}getClassName(){return"FlowGraphDoNBlock"}}var i=!1;function Yx(){if(i)return;i=!0,o("FlowGraphDoNBlock",Hx)}
export{Hx,Yx};

//# debugId=177D8A92B82BA5CD64756E2164756E21
//# sourceMappingURL=site-j0szzk4t.js.map
