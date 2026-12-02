import{Ce}from"./site-t2b1v858.js";import{A,Qe}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class Ix extends Ce{constructor(t){super(t);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this.registerDataInput("onTrue",A),this.onFalse=this.registerDataInput("onFalse",A),this.output=this.registerDataOutput("output",A)}_updateOutputs(t){let i=this.condition.getValue(t);this.output.setValue(i?this.onTrue.getValue(t):this.onFalse.getValue(t),t)}getClassName(){return"FlowGraphConditionalBlock"}}var e=!1;function wx(){if(e)return;e=!0,o("FlowGraphConditionalBlock",Ix)}
export{Ix,wx};

//# debugId=50BF346EEFAD03D564756E2164756E21
//# sourceMappingURL=site-1yh2bbj7.js.map
