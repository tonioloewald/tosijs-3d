import{Je}from"./site-7g1e6stt.js";import{k}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class Gx extends Je{constructor(t){super(t);this.count=this.registerDataInput("count",k),this.reset=this._registerSignalInput("reset"),this.currentCount=this.registerDataOutput("currentCount",k)}_execute(t,u){if(u===this.reset){t._setExecutionVariable(this,"debounceCount",0);return}let i=this.count.getValue(t),e=t._getExecutionVariable(this,"debounceCount",0)+1;if(this.currentCount.setValue(e,t),t._setExecutionVariable(this,"debounceCount",e),e>=i)this.out._activateSignal(t),t._setExecutionVariable(this,"debounceCount",0)}getClassName(){return"FlowGraphDebounceBlock"}}var r=!1;function zx(){if(r)return;r=!0,o("FlowGraphDebounceBlock",Gx)}
export{Gx,zx};

//# debugId=3296727833054CB664756E2164756E21
//# sourceMappingURL=site-dymvnyy7.js.map
