import{Je}from"./site-7g1e6stt.js";import{E,k,Qe}from"./site-5xw92ewf.js";import{Ms}from"./site-35mx48rv.js";import{o}from"./site-cy120v48.js";class Xg extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",E),this.volume=this.registerDataInput("volume",k,1),this.startOffset=this.registerDataInput("startOffset",k,0),this.loop=this.registerDataInput("loop",Qe,!1)}_execute(t,i){let e=Ms(t,this.sound.getValue(t));if(!e){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}let r=this.volume.getValue(t),a=this.startOffset.getValue(t),l=this.loop.getValue(t);e.play({volume:r,startOffset:a,loop:l}),this.out._activateSignal(t)}getClassName(){return"FlowGraphPlaySoundBlock"}}var s=!1;function $g(){if(s)return;s=!0,o("FlowGraphPlaySoundBlock",Xg)}
export{Xg,$g};

//# debugId=1A1C965A1526CC6564756E2164756E21
//# sourceMappingURL=site-16kyykyw.js.map
