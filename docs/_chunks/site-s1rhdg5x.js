import{gi}from"./site-dpg3ymfr.js";import{_i}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";var t="sceneReady";class qv extends gi{get eventKey(){return t}constructor(){super();this.initPriority=-1,this.type="SceneReady",this.eventRef=this.registerDataOutput("event",_i)}_updateOutputs(e){this.eventRef.setValue(e.getEventReference(t),e)}_executeEvent(e,n){return this.eventRef.setValue(e.getEventReference(t),e),this._execute(e),!0}_preparePendingTasks(e){}_cancelPendingTasks(e){}getClassName(){return"FlowGraphSceneReadyEventBlock"}}var r=!1;function Zv(){if(r)return;r=!0,o("FlowGraphSceneReadyEventBlock",qv)}
export{qv,Zv};

//# debugId=44675EA07342AFBA64756E2164756E21
//# sourceMappingURL=site-s1rhdg5x.js.map
