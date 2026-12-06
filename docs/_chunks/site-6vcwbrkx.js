import{Je}from"./site-dpg3ymfr.js";import{A,k}from"./site-jx43j13x.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-j0e6vwbt.js";class Kg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",A),this.volume=this.registerDataInput("volume",k,1)}_execute(e,i){let t=Ps(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}let u=this.volume.getValue(e);t.volume=u,this.out._activateSignal(e)}getClassName(){return"FlowGraphSetSoundVolumeBlock"}}var r=!1;function Jg(){if(r)return;r=!0,o("FlowGraphSetSoundVolumeBlock",Kg)}
export{Kg,Jg};

//# debugId=0DAE5E59116F2CFD64756E2164756E21
//# sourceMappingURL=site-6vcwbrkx.js.map
