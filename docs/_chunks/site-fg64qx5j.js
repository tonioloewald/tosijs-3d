import{Ce}from"./site-dpg3ymfr.js";import{A,_i}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class w_ extends Ce{constructor(t){super(t);this.functionName=this.registerDataInput("functionName",_i),this.object=this.registerDataInput("object",A),this.context=this.registerDataInput("context",A,null),this.output=this.registerDataOutput("output",A)}_updateOutputs(t){let i=this.functionName.getValue(t),n=this.object.getValue(t),s=this.context.getValue(t);if(n&&i){let e=n[i];if(e&&typeof e==="function")this.output.setValue(e.bind(s),t)}}getClassName(){return"FlowGraphFunctionReference"}}var r=!1;function I_(){if(r)return;r=!0,o("FlowGraphFunctionReference",w_)}
export{w_,I_};

//# debugId=8B4E62896CF9677A64756E2164756E21
//# sourceMappingURL=site-fg64qx5j.js.map
