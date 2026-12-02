import{Ce}from"./site-t2b1v858.js";import{A,xi}from"./site-7nm6573s.js";import{ve}from"./site-mw57bgeh.js";import{o}from"./site-56zt7q5q.js";class C_ extends Ce{constructor(e){super(e);this.config=e,this.object=this.registerDataInput("object",A),this.array=this.registerDataInput("array",A),this.index=this.registerDataOutput("index",xi,new ve(-1))}_updateOutputs(e){let i=this.object.getValue(e),t=this.array.getValue(e);if(t)this.index.setValue(new ve(t.indexOf(i)),e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphIndexOfBlock"}}var r=!1;function E_(){if(r)return;r=!0,o("FlowGraphIndexOfBlock",C_)}
export{C_,E_};

//# debugId=1A1BE92E82A11CC564756E2164756E21
//# sourceMappingURL=site-7rfzxqgd.js.map
