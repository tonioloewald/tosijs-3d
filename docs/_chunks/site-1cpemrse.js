import{Ce,mi}from"./site-cp2vp2rv.js";import{A}from"./site-tespse1k.js";import{ve}from"./site-732nfzzr.js";import{o}from"./site-baf63hrx.js";class T_ extends Ce{constructor(e){super(e);this.config=e,this.array=this.registerDataInput("array",A),this.index=this.registerDataInput("index",A,new ve(-1)),this.value=this.registerDataOutput("value",A)}_updateOutputs(e){let i=this.array.getValue(e),r=this.index.getValue(e);if(r===void 0||r===null){this.value.setValue(null,e);return}let t;if(typeof r==="string"){let a=e.decodeIndexReference(r,this.config.referenceCollection);if(a===void 0){this.value.setValue(null,e);return}t=a}else t=mi(r);if(i&&t>=0&&t<i.length)this.value.setValue(i[t],e);else this.value.setValue(null,e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphArrayIndexBlock"}}var s=!1;function C_(){if(s)return;s=!0,o("FlowGraphArrayIndexBlock",T_)}
export{T_,C_};

//# debugId=C766DA635274414964756E2164756E21
//# sourceMappingURL=site-1cpemrse.js.map
