import{Je}from"./site-cp2vp2rv.js";import{A,et}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class n_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.force=this.registerDataInput("force",et),this.location=this.registerDataInput("location",et)}_execute(t,a){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let i=this.force.getValue(t),s=this.location.getValue(t);e.applyForce(i,s),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyForceBlock"}}var r=!1;function o_(){if(r)return;r=!0,o("FlowGraphApplyForceBlock",n_)}
export{n_,o_};

//# debugId=16F253CE5044069B64756E2164756E21
//# sourceMappingURL=site-mdpjyydx.js.map
