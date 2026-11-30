import{it}from"./site-1389mmzc.js";import{V}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Bg extends it{constructor(e){super(e);this.count=this.registerDataInput("count",V),this.reset=this._registerSignalInput("reset"),this.currentCount=this.registerDataOutput("currentCount",V)}_execute(e,u){if(u===this.reset){e._setExecutionVariable(this,"debounceCount",0);return}let i=this.count.getValue(e),t=e._getExecutionVariable(this,"debounceCount",0)+1;if(this.currentCount.setValue(t,e),e._setExecutionVariable(this,"debounceCount",t),t>=i)this.out._activateSignal(e),e._setExecutionVariable(this,"debounceCount",0)}getClassName(){return"FlowGraphDebounceBlock"}}var r=!1;function Fg(){if(r)return;r=!0,o("FlowGraphDebounceBlock",Bg)}Fg();
export{Bg,Fg};

//# debugId=36FF18EE0D42864C64756E2164756E21
//# sourceMappingURL=site-93v4q750.js.map
