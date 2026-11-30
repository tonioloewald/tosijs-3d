import{it}from"./site-1389mmzc.js";import{w}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Qp extends it{constructor(e){super(e);this.sound=this.registerDataInput("sound",w)}_execute(e,s){let t=this.sound.getValue(e);if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}if(t.state===5)t.resume();else if(t.state===2||t.state===3)t.pause();this.out._activateSignal(e)}getClassName(){return"FlowGraphPauseSoundBlock"}}var r=!1;function qp(){if(r)return;r=!0,o("FlowGraphPauseSoundBlock",Qp)}qp();
export{Qp,qp};

//# debugId=387A047F3A4DCAC064756E2164756E21
//# sourceMappingURL=site-b6b9ehs8.js.map
