import{Ce,Bo,mi}from"./site-dpg3ymfr.js";import{A}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class P_ extends Ce{constructor(e){super(e);this.config=e,this._inputCases=new Map,this.case=this.registerDataInput("case",A,NaN),this.default=this.registerDataInput("default",A),this.value=this.registerDataOutput("value",A);let s=this.config.cases||[];for(let t of s){if(t=mi(t),this.config.treatCasesAsIntegers){if(t=t|0,this._inputCases.has(t))return}this._inputCases.set(t,this.registerDataInput(`in_${t}`,A))}}_updateOutputs(e){let s=this.case.getValue(e),t;if(Bo(s))t=this._getOutputValueForCase(mi(s),e);if(!t)t=this.default.getValue(e);this.value.setValue(t,e)}_getOutputValueForCase(e,s){return this._inputCases.get(e)?.getValue(s)}getClassName(){return"FlowGraphDataSwitchBlock"}}var a=!1;function O_(){if(a)return;a=!0,o("FlowGraphDataSwitchBlock",P_)}
export{P_,O_};

//# debugId=DC8EB69F5CC5739F64756E2164756E21
//# sourceMappingURL=site-40sf5bd3.js.map
