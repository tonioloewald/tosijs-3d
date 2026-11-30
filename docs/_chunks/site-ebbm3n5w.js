import{it}from"./site-1389mmzc.js";import{V}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Px extends it{constructor(t){super(t);this.count=this.registerDataOutput("count",V),this.reset=this._registerSignalInput("reset")}_execute(t,i){if(i===this.reset){t._setExecutionVariable(this,"count",0),this.count.setValue(0,t);return}let e=t._getExecutionVariable(this,"count",0)+1;t._setExecutionVariable(this,"count",e),this.count.setValue(e,t),this.out._activateSignal(t)}getClassName(){return"FlowGraphCallCounterBlock"}}var r=!1;function Mx(){if(r)return;r=!0,o("FlowGraphCallCounterBlock",Px)}Mx();
export{Px,Mx};

//# debugId=817F6E87DF2AFC6064756E2164756E21
//# sourceMappingURL=site-ebbm3n5w.js.map
