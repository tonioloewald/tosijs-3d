import{ri}from"./site-dpg3ymfr.js";import{o}from"./site-j0e6vwbt.js";class Zx extends ri{constructor(e){super(e);this.config=e,this.executionSignals=[],this.setNumberOfOutputSignals(this.config.outputSignalCount)}_execute(e){for(let t=0;t<this.executionSignals.length;t++)this.executionSignals[t]._activateSignal(e)}setNumberOfOutputSignals(e=1){while(this.executionSignals.length>e){let t=this.executionSignals.pop();if(t)t.disconnectFromAll(),this._unregisterSignalOutput(t.name)}while(this.executionSignals.length<e)this.executionSignals.push(this._registerSignalOutput(`out_${this.executionSignals.length}`))}getClassName(){return"FlowGraphSequenceBlock"}}var i=!1;function Kx(){if(i)return;i=!0,o("FlowGraphSequenceBlock",Zx)}
export{Zx,Kx};

//# debugId=5CFB932C5E502A8A64756E2164756E21
//# sourceMappingURL=site-v76y989d.js.map
