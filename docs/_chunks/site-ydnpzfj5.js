import{ri}from"./site-dpg3ymfr.js";import{Qe}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class kv extends ri{constructor(e){super(e);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this._registerSignalOutput("onTrue"),this.onFalse=this._registerSignalOutput("onFalse")}_execute(e){if(this.condition.getValue(e))this.onTrue._activateSignal(e);else this.onFalse._activateSignal(e)}getClassName(){return"FlowGraphBranchBlock"}}var t=!1;function Vv(){if(t)return;t=!0,o("FlowGraphBranchBlock",kv)}
export{kv,Vv};

//# debugId=FB3049ADAFD4DCE364756E2164756E21
//# sourceMappingURL=site-ydnpzfj5.js.map
