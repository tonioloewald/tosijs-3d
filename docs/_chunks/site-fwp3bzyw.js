import{ri}from"./site-7g1e6stt.js";import{Qe}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class kv extends ri{constructor(e){super(e);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this._registerSignalOutput("onTrue"),this.onFalse=this._registerSignalOutput("onFalse")}_execute(e){if(this.condition.getValue(e))this.onTrue._activateSignal(e);else this.onFalse._activateSignal(e)}getClassName(){return"FlowGraphBranchBlock"}}var t=!1;function Vv(){if(t)return;t=!0,o("FlowGraphBranchBlock",kv)}
export{kv,Vv};

//# debugId=FB3049ADAFD4DCE364756E2164756E21
//# sourceMappingURL=site-fwp3bzyw.js.map
