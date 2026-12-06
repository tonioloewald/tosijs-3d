import{xu}from"./site-yrnz4n5g.js";import{kd}from"./site-vpesx2ym.js";class sS extends xu{constructor(e,t){super(e,t)}}class hm extends sS{constructor(e,t){super(e,t);this._subGraph=new hm._SubGraph(this)}async _initAsync(e){if(await this._subGraph.initAsync(e),this.engine.mainOut){if(!this._connect(this.engine.mainOut))throw Error("Connect failed")}this.engine._addMainBus(this)}dispose(){super.dispose(),this.engine._removeMainBus(this)}get _inNode(){return this._subGraph._inNode}get _outNode(){return this._subGraph._outNode}_connect(e){if(!super._connect(e))return!1;if(e._inNode)this._outNode?.connect(e._inNode);return!0}_disconnect(e){if(!super._disconnect(e))return!1;if(e._inNode)this._outNode?.disconnect(e._inNode);return!0}getClassName(){return"_WebAudioMainBus"}}hm._SubGraph=class extends kd{get _downstreamNodes(){return this._owner._downstreamNodes??null}};
export{sS,hm};

//# debugId=CCE17A9BDD0A1D3564756E2164756E21
//# sourceMappingURL=site-cpgdr540.js.map
