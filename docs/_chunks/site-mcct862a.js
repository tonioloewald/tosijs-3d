import{Ce,Fo,mi}from"./site-7g1e6stt.js";import{E}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class P_ extends Ce{constructor(e){super(e);this.config=e,this._inputCases=new Map,this.case=this.registerDataInput("case",E,NaN),this.default=this.registerDataInput("default",E),this.value=this.registerDataOutput("value",E);let s=this.config.cases||[];for(let t of s){if(t=mi(t),this.config.treatCasesAsIntegers){if(t=t|0,this._inputCases.has(t))return}this._inputCases.set(t,this.registerDataInput(`in_${t}`,E))}}_updateOutputs(e){let s=this.case.getValue(e),t;if(Fo(s))t=this._getOutputValueForCase(mi(s),e);if(!t)t=this.default.getValue(e);this.value.setValue(t,e)}_getOutputValueForCase(e,s){return this._inputCases.get(e)?.getValue(s)}getClassName(){return"FlowGraphDataSwitchBlock"}}var a=!1;function M_(){if(a)return;a=!0,o("FlowGraphDataSwitchBlock",P_)}
export{P_,M_};

//# debugId=0D3628E42E96A46564756E2164756E21
//# sourceMappingURL=site-mcct862a.js.map
