import{Ph,Ce,mi}from"./site-cp2vp2rv.js";import{A}from"./site-tespse1k.js";import{ve}from"./site-732nfzzr.js";import{o}from"./site-baf63hrx.js";class Nx extends Ce{constructor(e){super(e);this.config=e,this.type=this.registerDataInput("type",A,e.type),this.value=this.registerDataOutput("value",A),this.index=this.registerDataInput("index",A,new ve(mi(e.index??-1)))}_updateOutputs(e){let s=this.type.getValue(e),r=this.index.getValue(e),i=Ph(e.assetsContext,s,mi(r),this.config.useIndexAsUniqueId);this.value.setValue(i,e)}getClassName(){return"FlowGraphGetAssetBlock"}}var t=!1;function Bx(){if(t)return;t=!0,o("FlowGraphGetAssetBlock",Nx)}
export{Nx,Bx};

//# debugId=3211DD48873D182164756E2164756E21
//# sourceMappingURL=site-6a75bbxk.js.map
