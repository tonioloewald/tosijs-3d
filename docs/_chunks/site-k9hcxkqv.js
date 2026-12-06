import{Je}from"./site-dpg3ymfr.js";import{Qe}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";import{c}from"./site-h3pwfkan.js";class cd extends Je{constructor(t){super(t);this.config=t,this.condition=this.registerDataInput("condition",Qe),this.executionFlow=this._registerSignalOutput("executionFlow"),this.completed=this._registerSignalOutput("completed"),this._unregisterSignalOutput("out")}_execute(t,r){let i=this.condition.getValue(t);if(this.config?.doWhile&&!i)this.executionFlow._activateSignal(t);let e=0;while(i){if(this.executionFlow._activateSignal(t),++e,e>=cd.MaxLoopCount){c.Warn("FlowGraphWhileLoopBlock: Max loop count reached. Breaking.");break}i=this.condition.getValue(t)}this.completed._activateSignal(t)}getClassName(){return"FlowGraphWhileLoopBlock"}}cd.MaxLoopCount=1000;var l=!1;function Rx(){if(l)return;l=!0,o("FlowGraphWhileLoopBlock",cd)}
export{cd,Rx};

//# debugId=E9A33835CF9CB14064756E2164756E21
//# sourceMappingURL=site-k9hcxkqv.js.map
