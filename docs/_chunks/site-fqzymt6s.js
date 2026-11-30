import{ct}from"./site-mzbp81g1.js";import{Fl}from"./site-ggt8e6yh.js";import{o}from"./site-v07t71z6.js";class Fm extends Fl{constructor(e){super(e);this.type="KeyDown",this.isRepeat=this.registerDataOutput("isRepeat",ct)}_executeEvent(e,t){let r=t.event.repeat??!1;if(r&&this.config?.ignoreRepeat)return!0;return this.isRepeat.setValue(r,e),super._executeEvent(e,t)}getClassName(){return"FlowGraphKeyDownEventBlock"}}o("FlowGraphKeyDownEventBlock",Fm);
export{Fm};

//# debugId=F5736D0DD6B310F264756E2164756E21
//# sourceMappingURL=site-fqzymt6s.js.map
