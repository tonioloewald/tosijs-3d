import{gr}from"./site-1389mmzc.js";import{ct}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Ax extends gr{constructor(e){super(e);this.condition=this.registerDataInput("condition",ct),this.onTrue=this._registerSignalOutput("onTrue"),this.onFalse=this._registerSignalOutput("onFalse")}_execute(e){if(this.condition.getValue(e))this.onTrue._activateSignal(e);else this.onFalse._activateSignal(e)}getClassName(){return"FlowGraphBranchBlock"}}var t=!1;function Ex(){if(t)return;t=!0,o("FlowGraphBranchBlock",Ax)}Ex();
export{Ax,Ex};

//# debugId=2BF26556BC50F5BD64756E2164756E21
//# sourceMappingURL=site-0n8wycay.js.map
