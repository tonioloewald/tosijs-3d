import{Ce}from"./site-7g1e6stt.js";import{E,_i}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class w_ extends Ce{constructor(t){super(t);this.functionName=this.registerDataInput("functionName",_i),this.object=this.registerDataInput("object",E),this.context=this.registerDataInput("context",E,null),this.output=this.registerDataOutput("output",E)}_updateOutputs(t){let i=this.functionName.getValue(t),n=this.object.getValue(t),s=this.context.getValue(t);if(n&&i){let e=n[i];if(e&&typeof e==="function")this.output.setValue(e.bind(s),t)}}getClassName(){return"FlowGraphFunctionReference"}}var r=!1;function I_(){if(r)return;r=!0,o("FlowGraphFunctionReference",w_)}
export{w_,I_};

//# debugId=E0358085E8987D8364756E2164756E21
//# sourceMappingURL=site-ryj8s9d2.js.map
