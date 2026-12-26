import{Mh,Ce,mi}from"./site-7g1e6stt.js";import{E}from"./site-5xw92ewf.js";import{ve}from"./site-tp5vewy5.js";import{o}from"./site-cy120v48.js";class Nx extends Ce{constructor(e){super(e);this.config=e,this.type=this.registerDataInput("type",E,e.type),this.value=this.registerDataOutput("value",E),this.index=this.registerDataInput("index",E,new ve(mi(e.index??-1)))}_updateOutputs(e){let s=this.type.getValue(e),r=this.index.getValue(e),i=Mh(e.assetsContext,s,mi(r),this.config.useIndexAsUniqueId);this.value.setValue(i,e)}getClassName(){return"FlowGraphGetAssetBlock"}}var t=!1;function Fx(){if(t)return;t=!0,o("FlowGraphGetAssetBlock",Nx)}
export{Nx,Fx};

//# debugId=50EFDFAFB85C49DB64756E2164756E21
//# sourceMappingURL=site-f70q9xqs.js.map
