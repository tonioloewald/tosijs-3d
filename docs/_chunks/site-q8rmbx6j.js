import{Ce}from"./site-cp2vp2rv.js";import{A,xi}from"./site-tespse1k.js";import{ve}from"./site-732nfzzr.js";import{o}from"./site-baf63hrx.js";class E_ extends Ce{constructor(e){super(e);this.config=e,this.object=this.registerDataInput("object",A),this.array=this.registerDataInput("array",A),this.index=this.registerDataOutput("index",xi,new ve(-1))}_updateOutputs(e){let i=this.object.getValue(e),t=this.array.getValue(e);if(t)this.index.setValue(new ve(t.indexOf(i)),e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphIndexOfBlock"}}var r=!1;function A_(){if(r)return;r=!0,o("FlowGraphIndexOfBlock",E_)}
export{E_,A_};

//# debugId=430473F41680F5DC64756E2164756E21
//# sourceMappingURL=site-q8rmbx6j.js.map
