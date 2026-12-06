import{Ss,gi}from"./site-dpg3ymfr.js";import{A,k}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class L_ extends gi{constructor(e){super(e);this.type="PointerOver",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",A,e?.targetMesh),this.meshUnderPointer=this.registerDataOutput("meshUnderPointer",A)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);this.meshUnderPointer.setValue(t.mesh,e);let i=t.out&&(t.out===r||Ss(t.out,r));if(this.pointerId.setValue(t.pointerId,e),!i&&(t.mesh===r||Ss(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOverEventBlock"}}var s=!1;function N_(){if(s)return;s=!0,o("FlowGraphPointerOverEventBlock",L_)}
export{L_,N_};

//# debugId=8AC66DABE2150D8064756E2164756E21
//# sourceMappingURL=site-p3b6xb1e.js.map
