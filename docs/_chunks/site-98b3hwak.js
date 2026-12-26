import{Ce}from"./site-7g1e6stt.js";import{E,xi}from"./site-5xw92ewf.js";import{ve}from"./site-tp5vewy5.js";import{o}from"./site-cy120v48.js";class E_ extends Ce{constructor(e){super(e);this.config=e,this.object=this.registerDataInput("object",E),this.array=this.registerDataInput("array",E),this.index=this.registerDataOutput("index",xi,new ve(-1))}_updateOutputs(e){let i=this.object.getValue(e),t=this.array.getValue(e);if(t)this.index.setValue(new ve(t.indexOf(i)),e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphIndexOfBlock"}}var r=!1;function R_(){if(r)return;r=!0,o("FlowGraphIndexOfBlock",E_)}
export{E_,R_};

//# debugId=F0389BED903C68C564756E2164756E21
//# sourceMappingURL=site-98b3hwak.js.map
