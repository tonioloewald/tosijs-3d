import{Ce}from"./site-t2b1v858.js";import{A,_i}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class A_ extends Ce{constructor(t){super(t);this.functionName=this.registerDataInput("functionName",_i),this.object=this.registerDataInput("object",A),this.context=this.registerDataInput("context",A,null),this.output=this.registerDataOutput("output",A)}_updateOutputs(t){let i=this.functionName.getValue(t),n=this.object.getValue(t),s=this.context.getValue(t);if(n&&i){let e=n[i];if(e&&typeof e==="function")this.output.setValue(e.bind(s),t)}}getClassName(){return"FlowGraphFunctionReference"}}var r=!1;function R_(){if(r)return;r=!0,o("FlowGraphFunctionReference",A_)}
export{A_,R_};

//# debugId=E1E7F905FCB2C0B164756E2164756E21
//# sourceMappingURL=site-zvkjxh92.js.map
