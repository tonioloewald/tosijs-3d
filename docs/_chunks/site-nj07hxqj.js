import{Ce}from"./site-7g1e6stt.js";import{E,et}from"./site-5xw92ewf.js";import{o,e,l}from"./site-cy120v48.js";class Lx extends Ce{constructor(t){super(t);this.sourceSystem=this.registerDataInput("sourceSystem",E),this.destinationSystem=this.registerDataInput("destinationSystem",E),this.inputCoordinates=this.registerDataInput("inputCoordinates",et),this.outputCoordinates=this.registerDataOutput("outputCoordinates",et)}_updateOutputs(t){let a=this.sourceSystem.getValue(t),n=this.destinationSystem.getValue(t),u=this.inputCoordinates.getValue(t),p=a.getWorldMatrix(),m=n.getWorldMatrix(),s=l.Matrix[0].copyFrom(m);s.invert();let r=l.Matrix[1];s.multiplyToRef(p,r);let d=this.outputCoordinates.getValue(t);e.TransformCoordinatesToRef(u,r,d)}getClassName(){return"FlowGraphTransformCoordinatesSystemBlock"}}var i=!1;function Bx(){if(i)return;i=!0,o("FlowGraphTransformCoordinatesSystemBlock",Lx)}
export{Lx,Bx};

//# debugId=7BD1BE6DE579E8E764756E2164756E21
//# sourceMappingURL=site-nj07hxqj.js.map
