import{Je}from"./site-cp2vp2rv.js";import{Qe}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";import{c}from"./site-h3pwfkan.js";class ld extends Je{constructor(t){super(t);this.config=t,this.condition=this.registerDataInput("condition",Qe),this.executionFlow=this._registerSignalOutput("executionFlow"),this.completed=this._registerSignalOutput("completed"),this._unregisterSignalOutput("out")}_execute(t,r){let i=this.condition.getValue(t);if(this.config?.doWhile&&!i)this.executionFlow._activateSignal(t);let e=0;while(i){if(this.executionFlow._activateSignal(t),++e,e>=ld.MaxLoopCount){c.Warn("FlowGraphWhileLoopBlock: Max loop count reached. Breaking.");break}i=this.condition.getValue(t)}this.completed._activateSignal(t)}getClassName(){return"FlowGraphWhileLoopBlock"}}ld.MaxLoopCount=1000;var l=!1;function Ax(){if(l)return;l=!0,o("FlowGraphWhileLoopBlock",ld)}
export{ld,Ax};

//# debugId=0727DD4AF305851164756E2164756E21
//# sourceMappingURL=site-yepv2jpn.js.map
