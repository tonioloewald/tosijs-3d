import{Je}from"./site-t2b1v858.js";import{k}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class Uv extends Je{constructor(t){super(t);this.count=this.registerDataOutput("count",k),this.reset=this._registerSignalInput("reset")}_execute(t,i){if(i===this.reset){t._setExecutionVariable(this,"count",0),this.count.setValue(0,t);return}let e=t._getExecutionVariable(this,"count",0)+1;t._setExecutionVariable(this,"count",e),this.count.setValue(e,t),this.out._activateSignal(t)}getClassName(){return"FlowGraphCallCounterBlock"}}var r=!1;function Wv(){if(r)return;r=!0,o("FlowGraphCallCounterBlock",Uv)}
export{Uv,Wv};

//# debugId=FCBEDFA50752265F64756E2164756E21
//# sourceMappingURL=site-x6rn5fvw.js.map
