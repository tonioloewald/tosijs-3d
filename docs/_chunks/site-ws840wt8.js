import{it}from"./site-1389mmzc.js";import{ct}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";import{c}from"./site-h3pwfkan.js";class ku extends it{constructor(t){super(t);this.config=t,this.condition=this.registerDataInput("condition",ct),this.executionFlow=this._registerSignalOutput("executionFlow"),this.completed=this._registerSignalOutput("completed"),this._unregisterSignalOutput("out")}_execute(t,l){let i=this.condition.getValue(t);if(this.config?.doWhile&&!i)this.executionFlow._activateSignal(t);let e=0;while(i){if(this.executionFlow._activateSignal(t),++e,e>=ku.MaxLoopCount){c.Warn("FlowGraphWhileLoopBlock: Max loop count reached. Breaking.");break}i=this.condition.getValue(t)}this.completed._activateSignal(t)}getClassName(){return"FlowGraphWhileLoopBlock"}}ku.MaxLoopCount=1000;var r=!1;function Tg(){if(r)return;r=!0,o("FlowGraphWhileLoopBlock",ku)}Tg();
export{ku,Tg};

//# debugId=BCF4C8F76EC1060D64756E2164756E21
//# sourceMappingURL=site-ws840wt8.js.map
