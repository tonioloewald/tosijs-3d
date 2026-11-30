import{it}from"./site-1389mmzc.js";import{w,mt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class am extends it{constructor(t){super(t);this.body=this.registerDataInput("body",w),this.impulse=this.registerDataInput("impulse",mt),this.location=this.registerDataInput("location",mt)}_execute(t,l){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let s=this.impulse.getValue(t),r=this.location.getValue(t);e.applyImpulse(s,r),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyImpulseBlock"}}var i=!1;function lm(){if(i)return;i=!0,o("FlowGraphApplyImpulseBlock",am)}lm();
export{am,lm};

//# debugId=305294FE559E38D564756E2164756E21
//# sourceMappingURL=site-96wt0grj.js.map
