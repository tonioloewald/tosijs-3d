import{gr}from"./site-1389mmzc.js";import{ct}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Ug extends gr{constructor(e){super(e);this.onOn=this._registerSignalOutput("onOn"),this.onOff=this._registerSignalOutput("onOff"),this.value=this.registerDataOutput("value",ct)}_execute(e,l){let t=e._getExecutionVariable(this,"value",typeof this.config?.startValue==="boolean"?!this.config.startValue:!1);if(t=!t,e._setExecutionVariable(this,"value",t),this.value.setValue(t,e),t)this.onOn._activateSignal(e);else this.onOff._activateSignal(e)}getClassName(){return"FlowGraphFlipFlopBlock"}}var i=!1;function Wg(){if(i)return;i=!0,o("FlowGraphFlipFlopBlock",Ug)}Wg();
export{Ug,Wg};

//# debugId=C0364074B0F184DF64756E2164756E21
//# sourceMappingURL=site-8jrdpw6h.js.map
