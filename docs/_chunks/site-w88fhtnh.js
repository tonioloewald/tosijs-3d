import{Je,mi,Sc}from"./site-cp2vp2rv.js";import{xi}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class zv extends Je{constructor(e){super(e);this.delayIndex=this.registerDataInput("delayIndex",xi)}_execute(e,l){let a=mi(this.delayIndex.getValue(e));if(a<0||isNaN(a)||!isFinite(a)){if(this.config?.ignoreInvalidDelay){this.out._activateSignal(e);return}return this._reportError(e,"Invalid delay index")}let i=e._getGlobalContextVariable("pendingDelays",[]),r=i[a];if(r)r.dispose(),delete i[a],e._setGlobalContextVariable("pendingDelays",i);Sc(e,a),this.out._activateSignal(e)}getClassName(){return"FlowGraphCancelDelayBlock"}}var t=!1;function Uv(){if(t)return;t=!0,o("FlowGraphCancelDelayBlock",zv)}
export{zv,Uv};

//# debugId=BE84DDD482E40C7964756E2164756E21
//# sourceMappingURL=site-w88fhtnh.js.map
