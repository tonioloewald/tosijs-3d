import{Ce,mi}from"./site-t2b1v858.js";import{A}from"./site-7nm6573s.js";import{ve}from"./site-mw57bgeh.js";import{o}from"./site-56zt7q5q.js";class y_ extends Ce{constructor(e){super(e);this.config=e,this.array=this.registerDataInput("array",A),this.index=this.registerDataInput("index",A,new ve(-1)),this.value=this.registerDataOutput("value",A)}_updateOutputs(e){let i=this.array.getValue(e),r=this.index.getValue(e);if(r===void 0||r===null){this.value.setValue(null,e);return}let t;if(typeof r==="string"){let a=e.decodeIndexReference(r,this.config.referenceCollection);if(a===void 0){this.value.setValue(null,e);return}t=a}else t=mi(r);if(i&&t>=0&&t<i.length)this.value.setValue(i[t],e);else this.value.setValue(null,e)}serialize(e){super.serialize(e)}getClassName(){return"FlowGraphArrayIndexBlock"}}var s=!1;function T_(){if(s)return;s=!0,o("FlowGraphArrayIndexBlock",y_)}
export{y_,T_};

//# debugId=F9F960AC63DEC93664756E2164756E21
//# sourceMappingURL=site-n70z08dz.js.map
