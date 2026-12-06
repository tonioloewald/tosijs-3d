import{Ce}from"./site-dpg3ymfr.js";import{A}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class X_ extends Ce{constructor(e){super(e);this.config=e,this.value=this.registerDataOutput("value",A,e.initialValue)}_updateOutputs(e){let a=this.config.variable;if(e.hasVariable(a))this.value.setValue(e.getVariable(a),e)}serialize(e){super.serialize(e),e.config.variable=this.config.variable}getClassName(){return"FlowGraphGetVariableBlock"}}var r=!1;function $_(){if(r)return;r=!0,o("FlowGraphGetVariableBlock",X_)}
export{X_,$_};

//# debugId=D15D80553510587B64756E2164756E21
//# sourceMappingURL=site-2e7sgez8.js.map
