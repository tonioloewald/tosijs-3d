import{ri}from"./site-t2b1v858.js";import{Qe}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class Hx extends ri{constructor(e){super(e);this.onOn=this._registerSignalOutput("onOn"),this.onOff=this._registerSignalOutput("onOff"),this.value=this.registerDataOutput("value",Qe)}_execute(e,l){let t=e._getExecutionVariable(this,"value",typeof this.config?.startValue==="boolean"?!this.config.startValue:!1);if(t=!t,e._setExecutionVariable(this,"value",t),this.value.setValue(t,e),t)this.onOn._activateSignal(e);else this.onOff._activateSignal(e)}getClassName(){return"FlowGraphFlipFlopBlock"}}var i=!1;function Yx(){if(i)return;i=!0,o("FlowGraphFlipFlopBlock",Hx)}
export{Hx,Yx};

//# debugId=308A30790EB7F2EE64756E2164756E21
//# sourceMappingURL=site-wm9vfshn.js.map
