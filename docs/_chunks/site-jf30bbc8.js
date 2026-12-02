import{Je}from"./site-t2b1v858.js";import{A,k,Qe}from"./site-7nm6573s.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-56zt7q5q.js";class Hg extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",A),this.volume=this.registerDataInput("volume",k,1),this.startOffset=this.registerDataInput("startOffset",k,0),this.loop=this.registerDataInput("loop",Qe,!1)}_execute(t,i){let e=Ps(t,this.sound.getValue(t));if(!e){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}let r=this.volume.getValue(t),a=this.startOffset.getValue(t),l=this.loop.getValue(t);e.play({volume:r,startOffset:a,loop:l}),this.out._activateSignal(t)}getClassName(){return"FlowGraphPlaySoundBlock"}}var s=!1;function Yg(){if(s)return;s=!0,o("FlowGraphPlaySoundBlock",Hg)}
export{Hg,Yg};

//# debugId=760DFD0AEA7B2F4F64756E2164756E21
//# sourceMappingURL=site-jf30bbc8.js.map
