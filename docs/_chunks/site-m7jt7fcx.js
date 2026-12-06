import{Je}from"./site-dpg3ymfr.js";import{A,et}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class o_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.force=this.registerDataInput("force",et),this.location=this.registerDataInput("location",et)}_execute(t,a){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let i=this.force.getValue(t),s=this.location.getValue(t);e.applyForce(i,s),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyForceBlock"}}var r=!1;function a_(){if(r)return;r=!0,o("FlowGraphApplyForceBlock",o_)}
export{o_,a_};

//# debugId=445C0FDAF4C4D4A264756E2164756E21
//# sourceMappingURL=site-m7jt7fcx.js.map
