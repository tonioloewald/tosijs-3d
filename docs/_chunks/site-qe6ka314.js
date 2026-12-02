import{ri}from"./site-t2b1v858.js";import{Qe}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class Bv extends ri{constructor(e){super(e);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this._registerSignalOutput("onTrue"),this.onFalse=this._registerSignalOutput("onFalse")}_execute(e){if(this.condition.getValue(e))this.onTrue._activateSignal(e);else this.onFalse._activateSignal(e)}getClassName(){return"FlowGraphBranchBlock"}}var t=!1;function Fv(){if(t)return;t=!0,o("FlowGraphBranchBlock",Bv)}
export{Bv,Fv};

//# debugId=2AFBAC55FE0827F064756E2164756E21
//# sourceMappingURL=site-qe6ka314.js.map
