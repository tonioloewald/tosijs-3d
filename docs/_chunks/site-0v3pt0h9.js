import{it}from"./site-1389mmzc.js";import{w,V}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Zp extends it{constructor(e){super(e);this.sound=this.registerDataInput("sound",w),this.volume=this.registerDataInput("volume",V,1)}_execute(e,i){let t=this.sound.getValue(e);if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}let u=this.volume.getValue(e);t.volume=u,this.out._activateSignal(e)}getClassName(){return"FlowGraphSetSoundVolumeBlock"}}var r=!1;function Kp(){if(r)return;r=!0,o("FlowGraphSetSoundVolumeBlock",Zp)}Kp();
export{Zp,Kp};

//# debugId=E5DB0AEB5A1E522B64756E2164756E21
//# sourceMappingURL=site-0v3pt0h9.js.map
