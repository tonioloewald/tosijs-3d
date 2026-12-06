import{Ss,gi}from"./site-cp2vp2rv.js";import{A,k}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class D_ extends gi{constructor(e){super(e);this.type="PointerOver",this.pointerId=this.registerDataOutput("pointerId",k),this.targetMesh=this.registerDataInput("targetMesh",A,e?.targetMesh),this.meshUnderPointer=this.registerDataOutput("meshUnderPointer",A)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);this.meshUnderPointer.setValue(t.mesh,e);let i=t.out&&(t.out===r||Ss(t.out,r));if(this.pointerId.setValue(t.pointerId,e),!i&&(t.mesh===r||Ss(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_getReferencedMesh(e){return this.targetMesh.getValue(e)}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOverEventBlock"}}var s=!1;function L_(){if(s)return;s=!0,o("FlowGraphPointerOverEventBlock",D_)}
export{D_,L_};

//# debugId=1483004F5FA4EE8E64756E2164756E21
//# sourceMappingURL=site-58bfft7z.js.map
