import{Ce}from"./site-dpg3ymfr.js";import{A,et}from"./site-jx43j13x.js";import{o,e,l}from"./site-j0e6vwbt.js";class Lx extends Ce{constructor(t){super(t);this.sourceSystem=this.registerDataInput("sourceSystem",A),this.destinationSystem=this.registerDataInput("destinationSystem",A),this.inputCoordinates=this.registerDataInput("inputCoordinates",et),this.outputCoordinates=this.registerDataOutput("outputCoordinates",et)}_updateOutputs(t){let a=this.sourceSystem.getValue(t),n=this.destinationSystem.getValue(t),u=this.inputCoordinates.getValue(t),p=a.getWorldMatrix(),m=n.getWorldMatrix(),s=l.Matrix[0].copyFrom(m);s.invert();let r=l.Matrix[1];s.multiplyToRef(p,r);let d=this.outputCoordinates.getValue(t);e.TransformCoordinatesToRef(u,r,d)}getClassName(){return"FlowGraphTransformCoordinatesSystemBlock"}}var i=!1;function Nx(){if(i)return;i=!0,o("FlowGraphTransformCoordinatesSystemBlock",Lx)}
export{Lx,Nx};

//# debugId=D8C8D44A4F1FBE3564756E2164756E21
//# sourceMappingURL=site-zhagda8c.js.map
