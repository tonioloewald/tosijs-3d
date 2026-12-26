import{Je}from"./site-7g1e6stt.js";import{E,k}from"./site-5xw92ewf.js";import{Ms}from"./site-35mx48rv.js";import{o}from"./site-cy120v48.js";class Kg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",E),this.volume=this.registerDataInput("volume",k,1)}_execute(e,i){let t=Ms(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}let u=this.volume.getValue(e);t.volume=u,this.out._activateSignal(e)}getClassName(){return"FlowGraphSetSoundVolumeBlock"}}var r=!1;function Jg(){if(r)return;r=!0,o("FlowGraphSetSoundVolumeBlock",Kg)}
export{Kg,Jg};

//# debugId=228DD3310061361E64756E2164756E21
//# sourceMappingURL=site-7f85qq7y.js.map
