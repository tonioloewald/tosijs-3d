import{Je}from"./site-t2b1v858.js";import{_i,Qe}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class i0 extends Je{constructor(t){super(t);this.event=this.registerDataInput("event",_i),this.stopImmediate=this.registerDataInput("stopImmediate",Qe,!1)}_execute(t){let i=this.event.getValue(t),a=this.stopImmediate.getValue(t);t.configuration.coordinator.stopEventPropagation(i,a),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopEventPropagationBlock"}}var e=!1;function r0(){if(e)return;e=!0,o("FlowGraphStopEventPropagationBlock",i0)}
export{i0,r0};

//# debugId=DCDC0EA1D54A434464756E2164756E21
//# sourceMappingURL=site-zxf2hct5.js.map
