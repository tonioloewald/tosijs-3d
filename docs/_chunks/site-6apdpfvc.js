import{Je,mi,Sc}from"./site-t2b1v858.js";import{xi}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class Gv extends Je{constructor(e){super(e);this.delayIndex=this.registerDataInput("delayIndex",xi)}_execute(e,l){let a=mi(this.delayIndex.getValue(e));if(a<0||isNaN(a)||!isFinite(a)){if(this.config?.ignoreInvalidDelay){this.out._activateSignal(e);return}return this._reportError(e,"Invalid delay index")}let i=e._getGlobalContextVariable("pendingDelays",[]),r=i[a];if(r)r.dispose(),delete i[a],e._setGlobalContextVariable("pendingDelays",i);Sc(e,a),this.out._activateSignal(e)}getClassName(){return"FlowGraphCancelDelayBlock"}}var t=!1;function zv(){if(t)return;t=!0,o("FlowGraphCancelDelayBlock",Gv)}
export{Gv,zv};

//# debugId=F6242EAF18A6B50B64756E2164756E21
//# sourceMappingURL=site-6apdpfvc.js.map
