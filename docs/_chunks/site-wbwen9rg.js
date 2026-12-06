import{Je}from"./site-cp2vp2rv.js";import{k}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class Wv extends Je{constructor(t){super(t);this.count=this.registerDataOutput("count",k),this.reset=this._registerSignalInput("reset")}_execute(t,i){if(i===this.reset){t._setExecutionVariable(this,"count",0),this.count.setValue(0,t);return}let e=t._getExecutionVariable(this,"count",0)+1;t._setExecutionVariable(this,"count",e),this.count.setValue(e,t),this.out._activateSignal(t)}getClassName(){return"FlowGraphCallCounterBlock"}}var r=!1;function Hv(){if(r)return;r=!0,o("FlowGraphCallCounterBlock",Wv)}
export{Wv,Hv};

//# debugId=8DB21487179B5A9464756E2164756E21
//# sourceMappingURL=site-wbwen9rg.js.map
