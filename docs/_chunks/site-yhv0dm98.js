import{Ce}from"./site-7g1e6stt.js";import{E}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class X_ extends Ce{constructor(e){super(e);this.config=e,this.value=this.registerDataOutput("value",E,e.initialValue)}_updateOutputs(e){let a=this.config.variable;if(e.hasVariable(a))this.value.setValue(e.getVariable(a),e)}serialize(e){super.serialize(e),e.config.variable=this.config.variable}getClassName(){return"FlowGraphGetVariableBlock"}}var r=!1;function $_(){if(r)return;r=!0,o("FlowGraphGetVariableBlock",X_)}
export{X_,$_};

//# debugId=B220EC9ACD0A555164756E2164756E21
//# sourceMappingURL=site-yhv0dm98.js.map
