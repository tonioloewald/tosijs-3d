import{ri}from"./site-cp2vp2rv.js";import{Qe}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class Yx extends ri{constructor(e){super(e);this.onOn=this._registerSignalOutput("onOn"),this.onOff=this._registerSignalOutput("onOff"),this.value=this.registerDataOutput("value",Qe)}_execute(e,l){let t=e._getExecutionVariable(this,"value",typeof this.config?.startValue==="boolean"?!this.config.startValue:!1);if(t=!t,e._setExecutionVariable(this,"value",t),this.value.setValue(t,e),t)this.onOn._activateSignal(e);else this.onOff._activateSignal(e)}getClassName(){return"FlowGraphFlipFlopBlock"}}var i=!1;function Xx(){if(i)return;i=!0,o("FlowGraphFlipFlopBlock",Yx)}
export{Yx,Xx};

//# debugId=46A45B5083AF604B64756E2164756E21
//# sourceMappingURL=site-m4wvkxsz.js.map
