import{Je}from"./site-cp2vp2rv.js";import{A,k,Qe}from"./site-tespse1k.js";import{Ps}from"./site-nm5b5g3n.js";import{o}from"./site-baf63hrx.js";class Yg extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",A),this.volume=this.registerDataInput("volume",k,1),this.startOffset=this.registerDataInput("startOffset",k,0),this.loop=this.registerDataInput("loop",Qe,!1)}_execute(t,i){let e=Ps(t,this.sound.getValue(t));if(!e){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}let r=this.volume.getValue(t),a=this.startOffset.getValue(t),l=this.loop.getValue(t);e.play({volume:r,startOffset:a,loop:l}),this.out._activateSignal(t)}getClassName(){return"FlowGraphPlaySoundBlock"}}var s=!1;function Xg(){if(s)return;s=!0,o("FlowGraphPlaySoundBlock",Yg)}
export{Yg,Xg};

//# debugId=2596164C8B3DEED664756E2164756E21
//# sourceMappingURL=site-8jhtpvs6.js.map
