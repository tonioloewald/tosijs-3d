import{ri}from"./site-dpg3ymfr.js";import{Qe}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class Xx extends ri{constructor(e){super(e);this.onOn=this._registerSignalOutput("onOn"),this.onOff=this._registerSignalOutput("onOff"),this.value=this.registerDataOutput("value",Qe)}_execute(e,l){let t=e._getExecutionVariable(this,"value",typeof this.config?.startValue==="boolean"?!this.config.startValue:!1);if(t=!t,e._setExecutionVariable(this,"value",t),this.value.setValue(t,e),t)this.onOn._activateSignal(e);else this.onOff._activateSignal(e)}getClassName(){return"FlowGraphFlipFlopBlock"}}var i=!1;function $x(){if(i)return;i=!0,o("FlowGraphFlipFlopBlock",Xx)}
export{Xx,$x};

//# debugId=317317E2C58AD00964756E2164756E21
//# sourceMappingURL=site-nk79yx7h.js.map
