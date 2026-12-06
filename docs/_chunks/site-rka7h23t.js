import{Ss,gi}from"./site-dpg3ymfr.js";import{A,k}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class B_ extends gi{constructor(e){super(e);this.type="PointerOut",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",A,e?.targetMesh),this.meshOutOfPointer=this.registerDataOutput("meshOutOfPointer",A)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);if(this.meshOutOfPointer.setValue(t.mesh,e),this.pointerId.setValue(t.pointerId,e),!(t.over&&(t.over===r||Ss(t.over,r)))&&(t.mesh===r||Ss(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOutEventBlock"}}var s=!1;function F_(){if(s)return;s=!0,o("FlowGraphPointerOutEventBlock",B_)}
export{B_,F_};

//# debugId=FCE9645441FF8DBF64756E2164756E21
//# sourceMappingURL=site-rka7h23t.js.map
