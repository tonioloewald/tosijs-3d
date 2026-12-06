import{Ss,gi}from"./site-cp2vp2rv.js";import{A,k}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class N_ extends gi{constructor(e){super(e);this.type="PointerOut",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",A,e?.targetMesh),this.meshOutOfPointer=this.registerDataOutput("meshOutOfPointer",A)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);if(this.meshOutOfPointer.setValue(t.mesh,e),this.pointerId.setValue(t.pointerId,e),!(t.over&&(t.over===r||Ss(t.over,r)))&&(t.mesh===r||Ss(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOutEventBlock"}}var s=!1;function B_(){if(s)return;s=!0,o("FlowGraphPointerOutEventBlock",N_)}
export{N_,B_};

//# debugId=06140491FB46793F64756E2164756E21
//# sourceMappingURL=site-ayqasen0.js.map
