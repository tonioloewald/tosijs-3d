import{Je}from"./site-cp2vp2rv.js";import{_i,Qe}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class r0 extends Je{constructor(t){super(t);this.event=this.registerDataInput("event",_i),this.stopImmediate=this.registerDataInput("stopImmediate",Qe,!1)}_execute(t){let i=this.event.getValue(t),a=this.stopImmediate.getValue(t);t.configuration.coordinator.stopEventPropagation(i,a),this.out._activateSignal(t)}getClassName(){return"FlowGraphStopEventPropagationBlock"}}var e=!1;function s0(){if(e)return;e=!0,o("FlowGraphStopEventPropagationBlock",r0)}
export{r0,s0};

//# debugId=C520FBA95BBA16AE64756E2164756E21
//# sourceMappingURL=site-1drnq7vv.js.map
