import{Ss,gi}from"./site-t2b1v858.js";import{A,k}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class M_ extends gi{constructor(e){super(e);this.type="PointerOver",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",A,e?.targetMesh),this.meshUnderPointer=this.registerDataOutput("meshUnderPointer",A)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);this.meshUnderPointer.setValue(t.mesh,e);let i=t.out&&(t.out===r||Ss(t.out,r));if(this.pointerId.setValue(t.pointerId,e),!i&&(t.mesh===r||Ss(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOverEventBlock"}}var s=!1;function D_(){if(s)return;s=!0,o("FlowGraphPointerOverEventBlock",M_)}
export{M_,D_};

//# debugId=7339FBC63F1EBA3764756E2164756E21
//# sourceMappingURL=site-avnxw81s.js.map
