import{Qe}from"./site-5xw92ewf.js";import{zc}from"./site-q8xytype.js";import{o}from"./site-cy120v48.js";class k_ extends zc{constructor(e){super(e);this.type="KeyDown",this.isRepeat=this.registerDataOutput("isRepeat",Qe)}_executeEvent(e,t){let r=t.event.repeat??!1;if(r&&this.config?.ignoreRepeat)return!0;return this.isRepeat.setValue(r,e),super._executeEvent(e,t)}getClassName(){return"FlowGraphKeyDownEventBlock"}}var s=!1;function V_(){if(s)return;s=!0,o("FlowGraphKeyDownEventBlock",k_)}
export{k_,V_};

//# debugId=3F5D5324620122FD64756E2164756E21
//# sourceMappingURL=site-vrz9rdqj.js.map
