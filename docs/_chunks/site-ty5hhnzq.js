import{Ce}from"./site-cp2vp2rv.js";import{A,Qe}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class Ix extends Ce{constructor(t){super(t);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this.registerDataInput("onTrue",A),this.onFalse=this.registerDataInput("onFalse",A),this.output=this.registerDataOutput("output",A)}_updateOutputs(t){let i=this.condition.getValue(t);this.output.setValue(i?this.onTrue.getValue(t):this.onFalse.getValue(t),t)}getClassName(){return"FlowGraphConditionalBlock"}}var e=!1;function Px(){if(e)return;e=!0,o("FlowGraphConditionalBlock",Ix)}
export{Ix,Px};

//# debugId=D6D6CDF35FAD837A64756E2164756E21
//# sourceMappingURL=site-ty5hhnzq.js.map
