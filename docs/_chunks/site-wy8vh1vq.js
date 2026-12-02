import{ri}from"./site-t2b1v858.js";import{o}from"./site-56zt7q5q.js";class Qx extends ri{constructor(e){super(e);this.config=e,this.executionSignals=[],this.setNumberOfOutputSignals(this.config.outputSignalCount)}_execute(e){for(let t=0;t<this.executionSignals.length;t++)this.executionSignals[t]._activateSignal(e)}setNumberOfOutputSignals(e=1){while(this.executionSignals.length>e){let t=this.executionSignals.pop();if(t)t.disconnectFromAll(),this._unregisterSignalOutput(t.name)}while(this.executionSignals.length<e)this.executionSignals.push(this._registerSignalOutput(`out_${this.executionSignals.length}`))}getClassName(){return"FlowGraphSequenceBlock"}}var i=!1;function qx(){if(i)return;i=!0,o("FlowGraphSequenceBlock",Qx)}
export{Qx,qx};

//# debugId=0F7A006EAB1FB93964756E2164756E21
//# sourceMappingURL=site-wy8vh1vq.js.map
