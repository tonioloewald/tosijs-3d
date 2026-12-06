import{Je}from"./site-cp2vp2rv.js";import{k}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class Vx extends Je{constructor(t){super(t);this.count=this.registerDataInput("count",k),this.reset=this._registerSignalInput("reset"),this.currentCount=this.registerDataOutput("currentCount",k)}_execute(t,u){if(u===this.reset){t._setExecutionVariable(this,"debounceCount",0);return}let i=this.count.getValue(t),e=t._getExecutionVariable(this,"debounceCount",0)+1;if(this.currentCount.setValue(e,t),t._setExecutionVariable(this,"debounceCount",e),e>=i)this.out._activateSignal(t),t._setExecutionVariable(this,"debounceCount",0)}getClassName(){return"FlowGraphDebounceBlock"}}var r=!1;function Gx(){if(r)return;r=!0,o("FlowGraphDebounceBlock",Vx)}
export{Vx,Gx};

//# debugId=BD099716DCD200A964756E2164756E21
//# sourceMappingURL=site-88vj6q2y.js.map
