import{Je}from"./site-t2b1v858.js";import{A}from"./site-7nm6573s.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-56zt7q5q.js";class Xg extends Je{constructor(t){super(t);this.sound=this.registerDataInput("sound",A)}_execute(t,i){let r=Ps(t,this.sound.getValue(t));if(!r){this._reportError(t,"No sound provided"),this.out._activateSignal(t);return}r.stop(),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopSoundBlock"}}var e=!1;function $g(){if(e)return;e=!0,o("FlowGraphStopSoundBlock",Xg)}
export{Xg,$g};

//# debugId=AE1D1866A02457D764756E2164756E21
//# sourceMappingURL=site-sr5nrzfr.js.map
