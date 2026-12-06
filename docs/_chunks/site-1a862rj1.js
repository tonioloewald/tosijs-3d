import{Je}from"./site-dpg3ymfr.js";import{A}from"./site-jx43j13x.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-j0e6vwbt.js";class qg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",A)}_execute(e,s){let t=Ps(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}if(t.state===5)t.resume();else if(t.state===2||t.state===3)t.pause();this.out._activateSignal(e)}getClassName(){return"FlowGraphPauseSoundBlock"}}var r=!1;function Zg(){if(r)return;r=!0,o("FlowGraphPauseSoundBlock",qg)}
export{qg,Zg};

//# debugId=BC6B7795AB1B833764756E2164756E21
//# sourceMappingURL=site-1a862rj1.js.map
