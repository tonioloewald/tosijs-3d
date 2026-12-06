import{ri}from"./site-cp2vp2rv.js";import{o}from"./site-baf63hrx.js";class qx extends ri{constructor(e){super(e);this.config=e,this.executionSignals=[],this.setNumberOfOutputSignals(this.config.outputSignalCount)}_execute(e){for(let t=0;t<this.executionSignals.length;t++)this.executionSignals[t]._activateSignal(e)}setNumberOfOutputSignals(e=1){while(this.executionSignals.length>e){let t=this.executionSignals.pop();if(t)t.disconnectFromAll(),this._unregisterSignalOutput(t.name)}while(this.executionSignals.length<e)this.executionSignals.push(this._registerSignalOutput(`out_${this.executionSignals.length}`))}getClassName(){return"FlowGraphSequenceBlock"}}var i=!1;function Zx(){if(i)return;i=!0,o("FlowGraphSequenceBlock",qx)}
export{qx,Zx};

//# debugId=4FA80945ED1F2EFF64756E2164756E21
//# sourceMappingURL=site-82f2efe2.js.map
