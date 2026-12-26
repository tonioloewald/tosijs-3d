import{Ce}from"./site-7g1e6stt.js";import{E,Qe}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class Px extends Ce{constructor(t){super(t);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this.registerDataInput("onTrue",E),this.onFalse=this.registerDataInput("onFalse",E),this.output=this.registerDataOutput("output",E)}_updateOutputs(t){let i=this.condition.getValue(t);this.output.setValue(i?this.onTrue.getValue(t):this.onFalse.getValue(t),t)}getClassName(){return"FlowGraphConditionalBlock"}}var e=!1;function Mx(){if(e)return;e=!0,o("FlowGraphConditionalBlock",Px)}
export{Px,Mx};

//# debugId=EFED48516EDE580B64756E2164756E21
//# sourceMappingURL=site-4cvb3rr7.js.map
