import{Je}from"./site-7g1e6stt.js";import{E,et}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class o_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",E),this.force=this.registerDataInput("force",et),this.location=this.registerDataInput("location",et)}_execute(t,a){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let i=this.force.getValue(t),s=this.location.getValue(t);e.applyForce(i,s),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyForceBlock"}}var r=!1;function a_(){if(r)return;r=!0,o("FlowGraphApplyForceBlock",o_)}
export{o_,a_};

//# debugId=5DE42CF1B411D60864756E2164756E21
//# sourceMappingURL=site-by1yd8s2.js.map
