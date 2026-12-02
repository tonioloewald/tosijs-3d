import{Je}from"./site-t2b1v858.js";import{A,k}from"./site-7nm6573s.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-56zt7q5q.js";class qg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",A),this.volume=this.registerDataInput("volume",k,1)}_execute(e,i){let t=Ps(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}let u=this.volume.getValue(e);t.volume=u,this.out._activateSignal(e)}getClassName(){return"FlowGraphSetSoundVolumeBlock"}}var r=!1;function Zg(){if(r)return;r=!0,o("FlowGraphSetSoundVolumeBlock",qg)}
export{qg,Zg};

//# debugId=21A15EDE57B3935F64756E2164756E21
//# sourceMappingURL=site-jsyt2p15.js.map
