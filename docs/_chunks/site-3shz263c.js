import{it}from"./site-1389mmzc.js";import{w}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class $p extends it{constructor(t){super(t);this.sound=this.registerDataInput("sound",w)}_execute(t,i){let r=this.sound.getValue(t);if(!r){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}r.stop(),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopSoundBlock"}}var e=!1;function jp(){if(e)return;e=!0,o("FlowGraphStopSoundBlock",$p)}jp();
export{$p,jp};

//# debugId=7E6B76FFE6A9F4D164756E2164756E21
//# sourceMappingURL=site-3shz263c.js.map
