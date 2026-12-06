import{ri}from"./site-cp2vp2rv.js";import{Qe}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class Fv extends ri{constructor(e){super(e);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this._registerSignalOutput("onTrue"),this.onFalse=this._registerSignalOutput("onFalse")}_execute(e){if(this.condition.getValue(e))this.onTrue._activateSignal(e);else this.onFalse._activateSignal(e)}getClassName(){return"FlowGraphBranchBlock"}}var t=!1;function kv(){if(t)return;t=!0,o("FlowGraphBranchBlock",Fv)}
export{Fv,kv};

//# debugId=37E9AB5F29CA159A64756E2164756E21
//# sourceMappingURL=site-r9amjgk1.js.map
