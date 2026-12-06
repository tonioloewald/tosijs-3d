import{Ce,mi}from"./site-dpg3ymfr.js";import{A}from"./site-jx43j13x.js";import{ve}from"./site-tamcwaf8.js";import{o}from"./site-j0e6vwbt.js";class C_ extends Ce{constructor(e){super(e);this.config=e,this.array=this.registerDataInput("array",A),this.index=this.registerDataInput("index",A,new ve(-1)),this.value=this.registerDataOutput("value",A)}_updateOutputs(e){let i=this.array.getValue(e),r=this.index.getValue(e);if(r===void 0||r===null){this.value.setValue(null,e);return}let t;if(typeof r==="string"){let a=e.decodeIndexReference(r,this.config.referenceCollection);if(a===void 0){this.value.setValue(null,e);return}t=a}else t=mi(r);if(i&&t>=0&&t<i.length)this.value.setValue(i[t],e);else this.value.setValue(null,e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphArrayIndexBlock"}}var s=!1;function E_(){if(s)return;s=!0,o("FlowGraphArrayIndexBlock",C_)}
export{C_,E_};

//# debugId=DDDD1C2104C53A7C64756E2164756E21
//# sourceMappingURL=site-qg63kgvm.js.map
