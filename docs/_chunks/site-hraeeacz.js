import{Je}from"./site-7g1e6stt.js";import{E}from"./site-5xw92ewf.js";import{Ms}from"./site-35mx48rv.js";import{o}from"./site-cy120v48.js";class jg extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",E)}_execute(t,i){let r=Ms(t,this.sound.getValue(t));if(!r){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}r.stop(),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopSoundBlock"}}var e=!1;function Qg(){if(e)return;e=!0,o("FlowGraphStopSoundBlock",jg)}
export{jg,Qg};

//# debugId=AA37FA4461F818B864756E2164756E21
//# sourceMappingURL=site-hraeeacz.js.map
