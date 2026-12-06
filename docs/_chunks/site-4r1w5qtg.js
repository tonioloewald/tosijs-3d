import{Je}from"./site-cp2vp2rv.js";import{A,et}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class h_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setAngularVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetAngularVelocityBlock"}}var i=!1;function d_(){if(i)return;i=!0,o("FlowGraphSetAngularVelocityBlock",h_)}
export{h_,d_};

//# debugId=DD8298DDDDF6D2EA64756E2164756E21
//# sourceMappingURL=site-4r1w5qtg.js.map
