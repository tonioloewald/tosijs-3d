import{Je,mi,yc}from"./site-7g1e6stt.js";import{xi}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class Uv extends Je{constructor(e){super(e);this.delayIndex=this.registerDataInput("delayIndex",xi)}_execute(e,l){let a=mi(this.delayIndex.getValue(e));if(a<0||isNaN(a)||!isFinite(a)){if(this.config?.ignoreInvalidDelay){this.out._activateSignal(e);return}return this._reportError(e,"Invalid delay index")}let i=e._getGlobalContextVariable("pendingDelays",[]),r=i[a];if(r)r.dispose(),delete i[a],e._setGlobalContextVariable("pendingDelays",i);yc(e,a),this.out._activateSignal(e)}getClassName(){return"FlowGraphCancelDelayBlock"}}var t=!1;function Wv(){if(t)return;t=!0,o("FlowGraphCancelDelayBlock",Uv)}
export{Uv,Wv};

//# debugId=9614DEEE9F50528564756E2164756E21
//# sourceMappingURL=site-zxn76sjd.js.map
