import{Qe}from"./site-jx43j13x.js";import{zc}from"./site-enfdmf1n.js";import{o}from"./site-j0e6vwbt.js";class k_ extends zc{constructor(e){super(e);this.type="KeyDown",this.isRepeat=this.registerDataOutput("isRepeat",Qe)}_executeEvent(e,t){let r=t.event.repeat??!1;if(r&&this.config?.ignoreRepeat)return!0;return this.isRepeat.setValue(r,e),super._executeEvent(e,t)}getClassName(){return"FlowGraphKeyDownEventBlock"}}var s=!1;function V_(){if(s)return;s=!0,o("FlowGraphKeyDownEventBlock",k_)}
export{k_,V_};

//# debugId=3F5D5324620122FD64756E2164756E21
//# sourceMappingURL=site-8e6qtv9j.js.map
