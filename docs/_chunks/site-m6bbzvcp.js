import{_i}from"./site-1389mmzc.js";import{V}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class jx extends _i{constructor(){super();this.type="SceneBeforeRender",this.timeSinceStart=this.registerDataOutput("timeSinceStart",V),this.deltaTime=this.registerDataOutput("deltaTime",V)}_preparePendingTasks(e){}_executeEvent(e,t){return this.timeSinceStart.setValue(t.timeSinceStart,e),this.deltaTime.setValue(t.deltaTime,e),this._execute(e),!0}_cancelPendingTasks(e){}getClassName(){return"FlowGraphSceneTickEventBlock"}}var r=!1;function Qx(){if(r)return;r=!0,o("FlowGraphSceneTickEventBlock",jx)}Qx();
export{jx,Qx};

//# debugId=55B7D30D6BFADFC464756E2164756E21
//# sourceMappingURL=site-m6bbzvcp.js.map
