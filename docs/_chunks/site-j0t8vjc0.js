import{Je}from"./site-cp2vp2rv.js";import{A}from"./site-tespse1k.js";import{Ps}from"./site-nm5b5g3n.js";import{o}from"./site-baf63hrx.js";class Qg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",A)}_execute(e,s){let t=Ps(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}if(t.state===5)t.resume();else if(t.state===2||t.state===3)t.pause();this.out._activateSignal(e)}getClassName(){return"FlowGraphPauseSoundBlock"}}var r=!1;function qg(){if(r)return;r=!0,o("FlowGraphPauseSoundBlock",Qg)}
export{Qg,qg};

//# debugId=D75BECAB0B60416464756E2164756E21
//# sourceMappingURL=site-j0t8vjc0.js.map
