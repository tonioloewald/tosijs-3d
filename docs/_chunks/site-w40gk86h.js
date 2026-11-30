import{ns,_i}from"./site-1389mmzc.js";import{w,V}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Dm extends _i{constructor(e){super(e);this.type="PointerOver",this.pointerId=this.registerDataOutput("pointerId",V),this.targetMesh=this.registerDataInput("targetMesh",w,e?.targetMesh),this.meshUnderPointer=this.registerDataOutput("meshUnderPointer",w)}_executeEvent(e,t){let r=this.targetMesh.getValue(e);this.meshUnderPointer.setValue(t.mesh,e);let i=t.out&&ns(t.out,r);if(this.pointerId.setValue(t.pointerId,e),!i&&(t.mesh===r||ns(t.mesh,r)))return this._execute(e),!this.config?.stopPropagation;return!0}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphPointerOverEventBlock"}}var s=!1;function Lm(){if(s)return;s=!0,o("FlowGraphPointerOverEventBlock",Dm)}Lm();
export{Dm,Lm};

//# debugId=B363DE8022F5058B64756E2164756E21
//# sourceMappingURL=site-w40gk86h.js.map
