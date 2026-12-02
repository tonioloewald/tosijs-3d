import{Ce}from"./site-t2b1v858.js";import{A}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class H_ extends Ce{constructor(e){super(e);this.config=e,this.value=this.registerDataOutput("value",A,e.initialValue)}_updateOutputs(e){let a=this.config.variable;if(e.hasVariable(a))this.value.setValue(e.getVariable(a),e)}serialize(e){super.serialize(e),e.config.variable=this.config.variable}getClassName(){return"FlowGraphGetVariableBlock"}}var r=!1;function Y_(){if(r)return;r=!0,o("FlowGraphGetVariableBlock",H_)}
export{H_,Y_};

//# debugId=FB5DB5A5359C399364756E2164756E21
//# sourceMappingURL=site-fd0e3aye.js.map
