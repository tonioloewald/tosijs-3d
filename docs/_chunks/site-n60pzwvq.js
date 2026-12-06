import{Je}from"./site-cp2vp2rv.js";import{A}from"./site-tespse1k.js";import{Ps}from"./site-nm5b5g3n.js";import{o}from"./site-baf63hrx.js";class $g extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",A)}_execute(t,i){let r=Ps(t,this.sound.getValue(t));if(!r){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}r.stop(),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopSoundBlock"}}var e=!1;function jg(){if(e)return;e=!0,o("FlowGraphStopSoundBlock",$g)}
export{$g,jg};

//# debugId=13FDE5998B918D0764756E2164756E21
//# sourceMappingURL=site-n60pzwvq.js.map
