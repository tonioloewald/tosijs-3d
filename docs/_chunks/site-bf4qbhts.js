import{$e,Uo,ci}from"./site-1389mmzc.js";import{w}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class wm extends $e{constructor(e){super(e);this.config=e,this._inputCases=new Map,this.case=this.registerDataInput("case",w,NaN),this.default=this.registerDataInput("default",w),this.value=this.registerDataOutput("value",w);let s=this.config.cases||[];for(let t of s){if(t=ci(t),this.config.treatCasesAsIntegers){if(t=t|0,this._inputCases.has(t))return}this._inputCases.set(t,this.registerDataInput(`in_${t}`,w))}}_updateOutputs(e){let s=this.case.getValue(e),t;if(Uo(s))t=this._getOutputValueForCase(ci(s),e);if(!t)t=this.default.getValue(e);this.value.setValue(t,e)}_getOutputValueForCase(e,s){return this._inputCases.get(e)?.getValue(s)}getClassName(){return"FlowGraphDataSwitchBlock"}}var a=!1;function Om(){if(a)return;a=!0,o("FlowGraphDataSwitchBlock",wm)}Om();
export{wm,Om};

//# debugId=17F2A6E81FA350C364756E2164756E21
//# sourceMappingURL=site-bf4qbhts.js.map
