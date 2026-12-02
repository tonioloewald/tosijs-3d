import{Ss,gi}from"./site-t2b1v858.js";import{A,k}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class L_ extends gi{constructor(e){super(e);this.type="PointerOut",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",A,e?.targetMesh),this.meshOutOfPointer=this.registerDataOutput("meshOutOfPointer",A)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);if(this.meshOutOfPointer.setValue(t.mesh,e),this.pointerId.setValue(t.pointerId,e),!(t.over&&(t.over===r||Ss(t.over,r)))&&(t.mesh===r||Ss(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOutEventBlock"}}var s=!1;function N_(){if(s)return;s=!0,o("FlowGraphPointerOutEventBlock",L_)}
export{L_,N_};

//# debugId=70C6D3F54985E0DD64756E2164756E21
//# sourceMappingURL=site-8vp2afcn.js.map
