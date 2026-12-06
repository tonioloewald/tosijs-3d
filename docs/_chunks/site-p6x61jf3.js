import{Ce}from"./site-dpg3ymfr.js";import{A,Qe}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class Px extends Ce{constructor(t){super(t);this.condition=this.registerDataInput("condition",Qe),this.onTrue=this.registerDataInput("onTrue",A),this.onFalse=this.registerDataInput("onFalse",A),this.output=this.registerDataOutput("output",A)}_updateOutputs(t){let i=this.condition.getValue(t);this.output.setValue(i?this.onTrue.getValue(t):this.onFalse.getValue(t),t)}getClassName(){return"FlowGraphConditionalBlock"}}var e=!1;function Ox(){if(e)return;e=!0,o("FlowGraphConditionalBlock",Px)}
export{Px,Ox};

//# debugId=D79DB7AAA712E76D64756E2164756E21
//# sourceMappingURL=site-p6x61jf3.js.map
