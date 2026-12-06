import{Je}from"./site-dpg3ymfr.js";import{k}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class Gx extends Je{constructor(t){super(t);this.count=this.registerDataInput("count",k),this.reset=this._registerSignalInput("reset"),this.currentCount=this.registerDataOutput("currentCount",k)}_execute(t,u){if(u===this.reset){t._setExecutionVariable(this,"debounceCount",0);return}let i=this.count.getValue(t),e=t._getExecutionVariable(this,"debounceCount",0)+1;if(this.currentCount.setValue(e,t),t._setExecutionVariable(this,"debounceCount",e),e>=i)this.out._activateSignal(t),t._setExecutionVariable(this,"debounceCount",0)}getClassName(){return"FlowGraphDebounceBlock"}}var r=!1;function zx(){if(r)return;r=!0,o("FlowGraphDebounceBlock",Gx)}
export{Gx,zx};

//# debugId=3296727833054CB664756E2164756E21
//# sourceMappingURL=site-yc2emg15.js.map
