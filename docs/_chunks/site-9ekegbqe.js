import{Ce}from"./site-cp2vp2rv.js";import{A}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class Y_ extends Ce{constructor(e){super(e);this.config=e,this.value=this.registerDataOutput("value",A,e.initialValue)}_updateOutputs(e){let a=this.config.variable;if(e.hasVariable(a))this.value.setValue(e.getVariable(a),e)}serialize(e){super.serialize(e),e.config.variable=this.config.variable}getClassName(){return"FlowGraphGetVariableBlock"}}var r=!1;function X_(){if(r)return;r=!0,o("FlowGraphGetVariableBlock",Y_)}
export{Y_,X_};

//# debugId=34457C0276F89D1964756E2164756E21
//# sourceMappingURL=site-9ekegbqe.js.map
