import{Je}from"./site-7g1e6stt.js";import{_i,Qe}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class s0 extends Je{constructor(t){super(t);this.event=this.registerDataInput("event",_i),this.stopImmediate=this.registerDataInput("stopImmediate",Qe,!1)}_execute(t){let i=this.event.getValue(t),a=this.stopImmediate.getValue(t);t.configuration.coordinator.stopEventPropagation(i,a),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopEventPropagationBlock"}}var e=!1;function n0(){if(e)return;e=!0,o("FlowGraphStopEventPropagationBlock",s0)}
export{s0,n0};

//# debugId=A247DABF3D8673A464756E2164756E21
//# sourceMappingURL=site-87xez76v.js.map
