import{Je}from"./site-t2b1v858.js";import{k}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class kx extends Je{constructor(t){super(t);this.count=this.registerDataInput("count",k),this.reset=this._registerSignalInput("reset"),this.currentCount=this.registerDataOutput("currentCount",k)}_execute(t,u){if(u===this.reset){t._setExecutionVariable(this,"debounceCount",0);return}let i=this.count.getValue(t),e=t._getExecutionVariable(this,"debounceCount",0)+1;if(this.currentCount.setValue(e,t),t._setExecutionVariable(this,"debounceCount",e),e>=i)this.out._activateSignal(t),t._setExecutionVariable(this,"debounceCount",0)}getClassName(){return"FlowGraphDebounceBlock"}}var r=!1;function Vx(){if(r)return;r=!0,o("FlowGraphDebounceBlock",kx)}
export{kx,Vx};

//# debugId=3E48FB1B13D4908C64756E2164756E21
//# sourceMappingURL=site-ggfhzeja.js.map
