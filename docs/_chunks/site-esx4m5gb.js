import{it}from"./site-1389mmzc.js";import{w,mt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class cm extends it{constructor(e){super(e);this.body=this.registerDataInput("body",w),this.velocity=this.registerDataInput("velocity",mt)}_execute(e,r){let t=this.body.getValue(e);if(!t){this._reportError(e,"No physics body provided"),this.out._activateSignal(e);return}t.setLinearVelocity(this.velocity.getValue(e)),this.out._activateSignal(e)}getClassName(){return"FlowGraphSetLinearVelocityBlock"}}var i=!1;function um(){if(i)return;i=!0,o("FlowGraphSetLinearVelocityBlock",cm)}um();
export{cm,um};

//# debugId=DADF7647F8259EEF64756E2164756E21
//# sourceMappingURL=site-esx4m5gb.js.map
