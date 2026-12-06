import{Ce}from"./site-cp2vp2rv.js";import{A,et}from"./site-tespse1k.js";import{o,e,l}from"./site-baf63hrx.js";class Dx extends Ce{constructor(t){super(t);this.sourceSystem=this.registerDataInput("sourceSystem",A),this.destinationSystem=this.registerDataInput("destinationSystem",A),this.inputCoordinates=this.registerDataInput("inputCoordinates",et),this.outputCoordinates=this.registerDataOutput("outputCoordinates",et)}_updateOutputs(t){let a=this.sourceSystem.getValue(t),n=this.destinationSystem.getValue(t),u=this.inputCoordinates.getValue(t),p=a.getWorldMatrix(),m=n.getWorldMatrix(),s=l.Matrix[0].copyFrom(m);s.invert();let r=l.Matrix[1];s.multiplyToRef(p,r);let d=this.outputCoordinates.getValue(t);e.TransformCoordinatesToRef(u,r,d)}getClassName(){return"FlowGraphTransformCoordinatesSystemBlock"}}var i=!1;function Lx(){if(i)return;i=!0,o("FlowGraphTransformCoordinatesSystemBlock",Dx)}
export{Dx,Lx};

//# debugId=DEC3FB61404D353364756E2164756E21
//# sourceMappingURL=site-n8251dr5.js.map
