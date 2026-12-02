import{Qe}from"./site-7nm6573s.js";import{zc}from"./site-86rs25zq.js";import{o}from"./site-56zt7q5q.js";class B_ extends zc{constructor(e){super(e);this.type="KeyDown",this.isRepeat=this.registerDataOutput("isRepeat",Qe)}_executeEvent(e,t){let r=t.event.repeat??!1;if(r&&this.config?.ignoreRepeat)return!0;return this.isRepeat.setValue(r,e),super._executeEvent(e,t)}getClassName(){return"FlowGraphKeyDownEventBlock"}}var s=!1;function F_(){if(s)return;s=!0,o("FlowGraphKeyDownEventBlock",B_)}
export{B_,F_};

//# debugId=BA4950602CDD44A064756E2164756E21
//# sourceMappingURL=site-9qh89j3x.js.map
