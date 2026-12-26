import{ys,gi}from"./site-7g1e6stt.js";import{E,k}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class N_ extends gi{constructor(e){super(e);this.type="PointerOut",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",E,e?.targetMesh),this.meshOutOfPointer=this.registerDataOutput("meshOutOfPointer",E)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);if(this.meshOutOfPointer.setValue(t.mesh,e),this.pointerId.setValue(t.pointerId,e),!(t.over&&(t.over===r||ys(t.over,r)))&&(t.mesh===r||ys(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOutEventBlock"}}var s=!1;function F_(){if(s)return;s=!0,o("FlowGraphPointerOutEventBlock",N_)}
export{N_,F_};

//# debugId=C95C0D9F9C40F67F64756E2164756E21
//# sourceMappingURL=site-8bajzyta.js.map
