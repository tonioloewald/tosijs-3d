import{Je}from"./site-dpg3ymfr.js";import{_i,Qe}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class s0 extends Je{constructor(t){super(t);this.event=this.registerDataInput("event",_i),this.stopImmediate=this.registerDataInput("stopImmediate",Qe,!1)}_execute(t){let i=this.event.getValue(t),a=this.stopImmediate.getValue(t);t.configuration.coordinator.stopEventPropagation(i,a),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopEventPropagationBlock"}}var e=!1;function n0(){if(e)return;e=!0,o("FlowGraphStopEventPropagationBlock",s0)}
export{s0,n0};

//# debugId=A247DABF3D8673A464756E2164756E21
//# sourceMappingURL=site-wrta94j6.js.map
