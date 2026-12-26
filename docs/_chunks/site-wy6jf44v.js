import{ys,gi}from"./site-7g1e6stt.js";import{E,k}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class L_ extends gi{constructor(e){super(e);this.type="PointerOver",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",E,e?.targetMesh),this.meshUnderPointer=this.registerDataOutput("meshUnderPointer",E)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);this.meshUnderPointer.setValue(t.mesh,e);let i=t.out&&(t.out===r||ys(t.out,r));if(this.pointerId.setValue(t.pointerId,e),!i&&(t.mesh===r||ys(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOverEventBlock"}}var s=!1;function B_(){if(s)return;s=!0,o("FlowGraphPointerOverEventBlock",L_)}
export{L_,B_};

//# debugId=91D224CC0155F68364756E2164756E21
//# sourceMappingURL=site-wy6jf44v.js.map
