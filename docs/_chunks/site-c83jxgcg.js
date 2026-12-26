import{gi}from"./site-7g1e6stt.js";import{_i}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";var t="sceneReady";class qv extends gi{get eventKey(){return t}constructor(){super();this.initPriority=-1,this.type="SceneReady",this.eventRef=this.registerDataOutput("event",_i)}_updateOutputs(e){this.eventRef.setValue(e.getEventReference(t),e)}_executeEvent(e,n){return this.eventRef.setValue(e.getEventReference(t),e),this._execute(e),!0}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphSceneReadyEventBlock"}}var r=!1;function Zv(){if(r)return;r=!0,o("FlowGraphSceneReadyEventBlock",qv)}
export{qv,Zv};

//# debugId=44675EA07342AFBA64756E2164756E21
//# sourceMappingURL=site-c83jxgcg.js.map
