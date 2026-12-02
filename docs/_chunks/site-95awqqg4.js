import{xu}from"./site-zbfy1a1z.js";import{kd}from"./site-m2h6wrnn.js";class rS extends xu{constructor(e,t){super(e,t)}}class hm extends rS{constructor(e,t){super(e,t);this._subGraph=new hm._SubGraph(this)}async _initAsync(e){if(await this._subGraph.initAsync(e),this.engine.mainOut){if(!this._connect(this.engine.mainOut))throw Error("Connect failed")}this.engine._addMainBus(this)}dispose(){super.dispose(),this.engine._removeMainBus(this)}get _inNode(){return this._subGraph._inNode}get _outNode(){return this._subGraph._outNode}_connect(e){if(!super._connect(e))return!1;if(e._inNode)this._outNode?.connect(e._inNode);return!0}_disconnect(e){if(!super._disconnect(e))return!1;if(e._inNode)this._outNode?.disconnect(e._inNode);return!0}getClassName(){return"_WebAudioMainBus"}}hm._SubGraph=class extends kd{get _downstreamNodes(){return this._owner._downstreamNodes??null}};
export{rS,hm};

//# debugId=97DE75FCA1C76F6E64756E2164756E21
//# sourceMappingURL=site-95awqqg4.js.map
