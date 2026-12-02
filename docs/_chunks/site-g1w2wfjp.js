import{gi}from"./site-t2b1v858.js";import{_i}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";var t="sceneReady";class jv extends gi{get eventKey(){return t}constructor(){super();this.initPriority=-1,this.type="SceneReady",this.eventRef=this.registerDataOutput("event",_i)}_updateOutputs(e){this.eventRef.setValue(e.getEventReference(t),e)}_executeEvent(e,n){return this.eventRef.setValue(e.getEventReference(t),e),this._execute(e),!0}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphSceneReadyEventBlock"}}var r=!1;function Qv(){if(r)return;r=!0,o("FlowGraphSceneReadyEventBlock",jv)}
export{jv,Qv};

//# debugId=42ACC59981BDBF4864756E2164756E21
//# sourceMappingURL=site-g1w2wfjp.js.map
