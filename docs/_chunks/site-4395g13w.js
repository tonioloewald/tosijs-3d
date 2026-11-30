import{it}from"./site-1389mmzc.js";import{w,mt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class nm extends it{constructor(t){super(t);this.body=this.registerDataInput("body",w),this.force=this.registerDataInput("force",mt),this.location=this.registerDataInput("location",mt)}_execute(t,a){let r=this.body.getValue(t);if(!r){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let i=this.force.getValue(t),s=this.location.getValue(t);r.applyForce(i,s),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyForceBlock"}}var e=!1;function om(){if(e)return;e=!0,o("FlowGraphApplyForceBlock",nm)}om();
export{nm,om};

//# debugId=424F13A8030C74B064756E2164756E21
//# sourceMappingURL=site-4395g13w.js.map
