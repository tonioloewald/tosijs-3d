import{xu}from"./site-jszr7jd8.js";import{Vd}from"./site-pvrvgphc.js";class nS extends xu{constructor(e,t){super(e,t)}}class dm extends nS{constructor(e,t){super(e,t);this._subGraph=new dm._SubGraph(this)}async _initAsync(e){if(await this._subGraph.initAsync(e),this.engine.mainOut){if(!this._connect(this.engine.mainOut))throw Error("Connect failed")}this.engine._addMainBus(this)}dispose(){super.dispose(),this.engine._removeMainBus(this)}get _inNode(){return this._subGraph._inNode}get _outNode(){return this._subGraph._outNode}_connect(e){if(!super._connect(e))return!1;if(e._inNode)this._outNode?.connect(e._inNode);return!0}_disconnect(e){if(!super._disconnect(e))return!1;if(e._inNode)this._outNode?.disconnect(e._inNode);return!0}getClassName(){return"_WebAudioMainBus"}}dm._SubGraph=class extends Vd{get _downstreamNodes(){return this._owner._downstreamNodes??null}};
export{nS,dm};

//# debugId=0E69AFB6DA54C9AF64756E2164756E21
//# sourceMappingURL=site-a25vadcy.js.map
