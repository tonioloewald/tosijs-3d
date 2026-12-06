import{Qe}from"./site-tespse1k.js";import{zc}from"./site-wq7d71d9.js";import{o}from"./site-baf63hrx.js";class F_ extends zc{constructor(e){super(e);this.type="KeyDown",this.isRepeat=this.registerDataOutput("isRepeat",Qe)}_executeEvent(e,t){let r=t.event.repeat??!1;if(r&&this.config?.ignoreRepeat)return!0;return this.isRepeat.setValue(r,e),super._executeEvent(e,t)}getClassName(){return"FlowGraphKeyDownEventBlock"}}var s=!1;function k_(){if(s)return;s=!0,o("FlowGraphKeyDownEventBlock",F_)}
export{F_,k_};

//# debugId=0AC04C373F674E6A64756E2164756E21
//# sourceMappingURL=site-f69cga5z.js.map
