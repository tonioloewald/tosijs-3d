import{Je}from"./site-dpg3ymfr.js";import{A,k,Qe}from"./site-jx43j13x.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-j0e6vwbt.js";class Xg extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",A),this.volume=this.registerDataInput("volume",k,1),this.startOffset=this.registerDataInput("startOffset",k,0),this.loop=this.registerDataInput("loop",Qe,!1)}_execute(t,i){let e=Ps(t,this.sound.getValue(t));if(!e){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}let r=this.volume.getValue(t),a=this.startOffset.getValue(t),l=this.loop.getValue(t);e.play({volume:r,startOffset:a,loop:l}),this.out._activateSignal(t)}getClassName(){return"FlowGraphPlaySoundBlock"}}var s=!1;function $g(){if(s)return;s=!0,o("FlowGraphPlaySoundBlock",Xg)}
export{Xg,$g};

//# debugId=E3841D713D5D46D464756E2164756E21
//# sourceMappingURL=site-5j5qea98.js.map
