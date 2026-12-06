import{Je}from"./site-dpg3ymfr.js";import{A}from"./site-jx43j13x.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-j0e6vwbt.js";class jg extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",A)}_execute(t,i){let r=Ps(t,this.sound.getValue(t));if(!r){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}r.stop(),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopSoundBlock"}}var e=!1;function Qg(){if(e)return;e=!0,o("FlowGraphStopSoundBlock",jg)}
export{jg,Qg};

//# debugId=C9A69CC7C66C66C564756E2164756E21
//# sourceMappingURL=site-zq3vv86k.js.map
