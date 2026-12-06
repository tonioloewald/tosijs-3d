import{Je}from"./site-dpg3ymfr.js";import{k}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class Hv extends Je{constructor(t){super(t);this.count=this.registerDataOutput("count",k),this.reset=this._registerSignalInput("reset")}_execute(t,i){if(i===this.reset){t._setExecutionVariable(this,"count",0),this.count.setValue(0,t);return}let e=t._getExecutionVariable(this,"count",0)+1;t._setExecutionVariable(this,"count",e),this.count.setValue(e,t),this.out._activateSignal(t)}getClassName(){return"FlowGraphCallCounterBlock"}}var r=!1;function Yv(){if(r)return;r=!0,o("FlowGraphCallCounterBlock",Hv)}
export{Hv,Yv};

//# debugId=B96E9792F8FB802C64756E2164756E21
//# sourceMappingURL=site-9r9p54fb.js.map
