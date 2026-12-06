import{Ce}from"./site-cp2vp2rv.js";import{A,_i}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class R_ extends Ce{constructor(t){super(t);this.functionName=this.registerDataInput("functionName",_i),this.object=this.registerDataInput("object",A),this.context=this.registerDataInput("context",A,null),this.output=this.registerDataOutput("output",A)}_updateOutputs(t){let i=this.functionName.getValue(t),n=this.object.getValue(t),s=this.context.getValue(t);if(n&&i){let e=n[i];if(e&&typeof e==="function")this.output.setValue(e.bind(s),t)}}getClassName(){return"FlowGraphFunctionReference"}}var r=!1;function w_(){if(r)return;r=!0,o("FlowGraphFunctionReference",R_)}
export{R_,w_};

//# debugId=00063EA3CD0B1FED64756E2164756E21
//# sourceMappingURL=site-dmpn7j85.js.map
