import{Ph,Ce,mi}from"./site-t2b1v858.js";import{A}from"./site-7nm6573s.js";import{ve}from"./site-mw57bgeh.js";import{o}from"./site-56zt7q5q.js";class Lx extends Ce{constructor(e){super(e);this.config=e,this.type=this.registerDataInput("type",A,e.type),this.value=this.registerDataOutput("value",A),this.index=this.registerDataInput("index",A,new ve(mi(e.index??-1)))}_updateOutputs(e){let s=this.type.getValue(e),r=this.index.getValue(e),i=Ph(e.assetsContext,s,mi(r),this.config.useIndexAsUniqueId);this.value.setValue(i,e)}getClassName(){return"FlowGraphGetAssetBlock"}}var t=!1;function Nx(){if(t)return;t=!0,o("FlowGraphGetAssetBlock",Lx)}
export{Lx,Nx};

//# debugId=825ADF21D2A9E16464756E2164756E21
//# sourceMappingURL=site-wxmhpx8g.js.map
