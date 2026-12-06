import{Je,mi,Sc}from"./site-dpg3ymfr.js";import{xi}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class Uv extends Je{constructor(e){super(e);this.delayIndex=this.registerDataInput("delayIndex",xi)}_execute(e,l){let a=mi(this.delayIndex.getValue(e));if(a<0||isNaN(a)||!isFinite(a)){if(this.config?.ignoreInvalidDelay){this.out._activateSignal(e);return}return this._reportError(e,"Invalid delay index")}let i=e._getGlobalContextVariable("pendingDelays",[]),r=i[a];if(r)r.dispose(),delete i[a],e._setGlobalContextVariable("pendingDelays",i);Sc(e,a),this.out._activateSignal(e)}getClassName(){return"FlowGraphCancelDelayBlock"}}var t=!1;function Wv(){if(t)return;t=!0,o("FlowGraphCancelDelayBlock",Uv)}
export{Uv,Wv};

//# debugId=2A2C7CAD2009D21364756E2164756E21
//# sourceMappingURL=site-rkvsjgaf.js.map
