import{ns,_i}from"./site-1389mmzc.js";import{w,V}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Nm extends _i{constructor(t){super(t);this.type="PointerOut",this.pointerId=this.registerDataOutput("pointerId",V),this.targetMesh=this.registerDataInput("targetMesh",w,t?.targetMesh),this.meshOutOfPointer=this.registerDataOutput("meshOutOfPointer",w)}_executeEvent(t,e){let r=this.targetMesh.getValue(t);if(this.meshOutOfPointer.setValue(e.mesh,t),this.pointerId.setValue(e.pointerId,t),!(e.over&&ns(e.mesh,r))&&(e.mesh===r||ns(e.mesh,r)))return this._execute(t),!this.config?.stopPropagation;return!0}_preparePendingTasks(t){}_cancelPendingTasks(t){}getClassName(){return"FlowGraphPointerOutEventBlock"}}var s=!1;function Bm(){if(s)return;s=!0,o("FlowGraphPointerOutEventBlock",Nm)}Bm();
export{Nm,Bm};

//# debugId=3019B46DE5BCB17F64756E2164756E21
//# sourceMappingURL=site-pevsaash.js.map
