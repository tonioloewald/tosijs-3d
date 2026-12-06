import{Je}from"./site-cp2vp2rv.js";import{A,k}from"./site-tespse1k.js";import{Ps}from"./site-nm5b5g3n.js";import{o}from"./site-baf63hrx.js";class Zg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",A),this.volume=this.registerDataInput("volume",k,1)}_execute(e,i){let t=Ps(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}let u=this.volume.getValue(e);t.volume=u,this.out._activateSignal(e)}getClassName(){return"FlowGraphSetSoundVolumeBlock"}}var r=!1;function Kg(){if(r)return;r=!0,o("FlowGraphSetSoundVolumeBlock",Zg)}
export{Zg,Kg};

//# debugId=FBFECA66404A268E64756E2164756E21
//# sourceMappingURL=site-mx2ta8h8.js.map
