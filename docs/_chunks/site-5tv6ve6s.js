import{it,ci}from"./site-1389mmzc.js";import{qt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class wx extends it{constructor(e){super(e);this.delayIndex=this.registerDataInput("delayIndex",qt)}_execute(e,a){let r=ci(this.delayIndex.getValue(e));if(r<0||isNaN(r)||!isFinite(r))return this._reportError(e,"Invalid delay index");let t=e._getGlobalContextVariable("pendingDelays",[])[r];if(t)t.dispose();this.out._activateSignal(e)}getClassName(){return"FlowGraphCancelDelayBlock"}}var l=!1;function Ox(){if(l)return;l=!0,o("FlowGraphCancelDelayBlock",wx)}Ox();
export{wx,Ox};

//# debugId=2E70E5E9DC9C185564756E2164756E21
//# sourceMappingURL=site-5tv6ve6s.js.map
