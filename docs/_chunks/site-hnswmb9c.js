import{mu,$e,ci}from"./site-1389mmzc.js";import{Ye,w}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Mg extends $e{constructor(e){super(e);this.config=e,this.type=this.registerDataInput("type",w,e.type),this.value=this.registerDataOutput("value",w),this.index=this.registerDataInput("index",w,new Ye(ci(e.index??-1)))}_updateOutputs(e){let s=this.type.getValue(e),r=this.index.getValue(e),i=mu(e.assetsContext,s,ci(r),this.config.useIndexAsUniqueId);this.value.setValue(i,e)}getClassName(){return"FlowGraphGetAssetBlock"}}var t=!1;function Dg(){if(t)return;t=!0,o("FlowGraphGetAssetBlock",Mg)}Dg();
export{Mg,Dg};

//# debugId=D314140D14FFD5BE64756E2164756E21
//# sourceMappingURL=site-hnswmb9c.js.map
