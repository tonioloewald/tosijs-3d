import{gi}from"./site-cp2vp2rv.js";import{_i}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";var t="sceneReady";class Qv extends gi{get eventKey(){return t}constructor(){super();this.initPriority=-1,this.type="SceneReady",this.eventRef=this.registerDataOutput("event",_i)}_updateOutputs(e){this.eventRef.setValue(e.getEventReference(t),e)}_executeEvent(e,n){return this.eventRef.setValue(e.getEventReference(t),e),this._execute(e),!0}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphSceneReadyEventBlock"}}var r=!1;function qv(){if(r)return;r=!0,o("FlowGraphSceneReadyEventBlock",Qv)}
export{Qv,qv};

//# debugId=86B24F10A77D0E4264756E2164756E21
//# sourceMappingURL=site-7pqzc28s.js.map
