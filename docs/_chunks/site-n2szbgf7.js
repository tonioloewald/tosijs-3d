import{Ce}from"./site-t2b1v858.js";import{A,et}from"./site-7nm6573s.js";import{o,e,l}from"./site-56zt7q5q.js";class Mx extends Ce{constructor(t){super(t);this.sourceSystem=this.registerDataInput("sourceSystem",A),this.destinationSystem=this.registerDataInput("destinationSystem",A),this.inputCoordinates=this.registerDataInput("inputCoordinates",et),this.outputCoordinates=this.registerDataOutput("outputCoordinates",et)}_updateOutputs(t){let a=this.sourceSystem.getValue(t),n=this.destinationSystem.getValue(t),u=this.inputCoordinates.getValue(t),p=a.getWorldMatrix(),m=n.getWorldMatrix(),s=l.Matrix[0].copyFrom(m);s.invert();let r=l.Matrix[1];s.multiplyToRef(p,r);let d=this.outputCoordinates.getValue(t);e.TransformCoordinatesToRef(u,r,d)}getClassName(){return"FlowGraphTransformCoordinatesSystemBlock"}}var i=!1;function Dx(){if(i)return;i=!0,o("FlowGraphTransformCoordinatesSystemBlock",Mx)}
export{Mx,Dx};

//# debugId=0BDF2467F3A8E53B64756E2164756E21
//# sourceMappingURL=site-n2szbgf7.js.map
