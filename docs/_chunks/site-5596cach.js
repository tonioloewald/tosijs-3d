import{it}from"./site-1389mmzc.js";import{w,V,ct}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Yp extends it{constructor(t){super(t);this.sound=this.registerDataInput("sound",w),this.volume=this.registerDataInput("volume",V,1),this.startOffset=this.registerDataInput("startOffset",V,0),this.loop=this.registerDataInput("loop",ct,!1)}_execute(t,i){let e=this.sound.getValue(t);if(!e){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}let r=this.volume.getValue(t),a=this.startOffset.getValue(t),l=this.loop.getValue(t);e.play({volume:r,startOffset:a,loop:l}),this.out._activateSignal(t)}getClassName(){return"FlowGraphPlaySoundBlock"}}var s=!1;function Xp(){if(s)return;s=!0,o("FlowGraphPlaySoundBlock",Yp)}Xp();
export{Yp,Xp};

//# debugId=90EF7D409CC8509164756E2164756E21
//# sourceMappingURL=site-5596cach.js.map
