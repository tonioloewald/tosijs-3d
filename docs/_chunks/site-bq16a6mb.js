import{Je}from"./site-dpg3ymfr.js";import{A,et}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class u_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setLinearVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetLinearVelocityBlock"}}var i=!1;function h_(){if(i)return;i=!0,o("FlowGraphSetLinearVelocityBlock",u_)}
export{u_,h_};

//# debugId=CF2B9AB72DCD387E64756E2164756E21
//# sourceMappingURL=site-bq16a6mb.js.map
