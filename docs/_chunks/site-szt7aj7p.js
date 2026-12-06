import{Ce}from"./site-dpg3ymfr.js";import{A,xi}from"./site-jx43j13x.js";import{ve}from"./site-tamcwaf8.js";import{o}from"./site-j0e6vwbt.js";class A_ extends Ce{constructor(e){super(e);this.config=e,this.object=this.registerDataInput("object",A),this.array=this.registerDataInput("array",A),this.index=this.registerDataOutput("index",xi,new ve(-1))}_updateOutputs(e){let i=this.object.getValue(e),t=this.array.getValue(e);if(t)this.index.setValue(new ve(t.indexOf(i)),e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphIndexOfBlock"}}var r=!1;function R_(){if(r)return;r=!0,o("FlowGraphIndexOfBlock",A_)}
export{A_,R_};

//# debugId=0EBD4CDA3B059AAB64756E2164756E21
//# sourceMappingURL=site-szt7aj7p.js.map
