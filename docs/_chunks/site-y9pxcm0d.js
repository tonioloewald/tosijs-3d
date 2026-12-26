import{Ce,mi}from"./site-7g1e6stt.js";import{E}from"./site-5xw92ewf.js";import{ve}from"./site-tp5vewy5.js";import{o}from"./site-cy120v48.js";class C_ extends Ce{constructor(e){super(e);this.config=e,this.array=this.registerDataInput("array",E),this.index=this.registerDataInput("index",E,new ve(-1)),this.value=this.registerDataOutput("value",E)}_updateOutputs(e){let i=this.array.getValue(e),r=this.index.getValue(e);if(r===void 0||r===null){this.value.setValue(null,e);return}let t;if(typeof r==="string"){let a=e.decodeIndexReference(r,this.config.referenceCollection);if(a===void 0){this.value.setValue(null,e);return}t=a}else t=mi(r);if(i&&t>=0&&t<i.length)this.value.setValue(i[t],e);else this.value.setValue(null,e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphArrayIndexBlock"}}var s=!1;function A_(){if(s)return;s=!0,o("FlowGraphArrayIndexBlock",C_)}
export{C_,A_};

//# debugId=A272EC0BC64D0A4B64756E2164756E21
//# sourceMappingURL=site-y9pxcm0d.js.map
