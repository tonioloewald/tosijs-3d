import{Je}from"./site-t2b1v858.js";import{A}from"./site-7nm6573s.js";import{Ps}from"./site-8ea804f5.js";import{o}from"./site-56zt7q5q.js";class jg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",A)}_execute(e,s){let t=Ps(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}if(t.state===5)t.resume();else if(t.state===2||t.state===3)t.pause();this.out._activateSignal(e)}getClassName(){return"FlowGraphPauseSoundBlock"}}var r=!1;function Qg(){if(r)return;r=!0,o("FlowGraphPauseSoundBlock",jg)}
export{jg,Qg};

//# debugId=C489553D2FE1E7DD64756E2164756E21
//# sourceMappingURL=site-acf6rch3.js.map
