import{Je}from"./site-7g1e6stt.js";import{E}from"./site-5xw92ewf.js";import{Ms}from"./site-35mx48rv.js";import{o}from"./site-cy120v48.js";class qg extends Je{constructor(e){super(e);this.sound=this.registerDataInput("sound",E)}_execute(e,s){let t=Ms(e,this.sound.getValue(e));if(!t){this._reportError(e,"No sound provided"),this.out._activateSignal(e);return}if(t.state===5)t.resume();else if(t.state===2||t.state===3)t.pause();this.out._activateSignal(e)}getClassName(){return"FlowGraphPauseSoundBlock"}}var r=!1;function Zg(){if(r)return;r=!0,o("FlowGraphPauseSoundBlock",qg)}
export{qg,Zg};

//# debugId=D19E44C94DB3057164756E2164756E21
//# sourceMappingURL=site-d0hwjs4a.js.map
