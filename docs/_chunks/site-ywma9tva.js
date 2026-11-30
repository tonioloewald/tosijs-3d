import{$e}from"./site-1389mmzc.js";import{Ye,w,qt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Am extends $e{constructor(e){super(e);this.config=e,this.object=this.registerDataInput("object",w),this.array=this.registerDataInput("array",w),this.index=this.registerDataOutput("index",qt,new Ye(-1))}_updateOutputs(e){let i=this.object.getValue(e),r=this.array.getValue(e);if(r)this.index.setValue(new Ye(r.indexOf(i)),e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphIndexOfBlock"}}var t=!1;function Em(){if(t)return;t=!0,o("FlowGraphIndexOfBlock",Am)}Em();
export{Am,Em};

//# debugId=F4357FA0B60D0B5A64756E2164756E21
//# sourceMappingURL=site-ywma9tva.js.map
