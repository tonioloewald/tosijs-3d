import{$e,ci}from"./site-1389mmzc.js";import{Ye,w}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class Tm extends $e{constructor(e){super(e);this.config=e,this.array=this.registerDataInput("array",w),this.index=this.registerDataInput("index",w,new Ye(-1)),this.value=this.registerDataOutput("value",w)}_updateOutputs(e){let r=this.array.getValue(e),t=ci(this.index.getValue(e));if(r&&t>=0&&t<r.length)this.value.setValue(r[t],e);else this.value.setValue(null,e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphArrayIndexBlock"}}var a=!1;function Cm(){if(a)return;a=!0,o("FlowGraphArrayIndexBlock",Tm)}Cm();
export{Tm,Cm};

//# debugId=DA575FFF9B2CA33664756E2164756E21
//# sourceMappingURL=site-dwk9xtf3.js.map
