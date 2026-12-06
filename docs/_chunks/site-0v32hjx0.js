import{Oh,Ce,mi}from"./site-dpg3ymfr.js";import{A}from"./site-jx43j13x.js";import{ve}from"./site-tamcwaf8.js";import{o}from"./site-j0e6vwbt.js";class Bx extends Ce{constructor(e){super(e);this.config=e,this.type=this.registerDataInput("type",A,e.type),this.value=this.registerDataOutput("value",A),this.index=this.registerDataInput("index",A,new ve(mi(e.index??-1)))}_updateOutputs(e){let s=this.type.getValue(e),r=this.index.getValue(e),i=Oh(e.assetsContext,s,mi(r),this.config.useIndexAsUniqueId);this.value.setValue(i,e)}getClassName(){return"FlowGraphGetAssetBlock"}}var t=!1;function Fx(){if(t)return;t=!0,o("FlowGraphGetAssetBlock",Bx)}
export{Bx,Fx};

//# debugId=1C26459655A3227764756E2164756E21
//# sourceMappingURL=site-0v32hjx0.js.map
