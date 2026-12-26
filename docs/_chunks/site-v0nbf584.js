import{Je}from"./site-7g1e6stt.js";import{E,et}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class d_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",E),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setAngularVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetAngularVelocityBlock"}}var i=!1;function f_(){if(i)return;i=!0,o("FlowGraphSetAngularVelocityBlock",d_)}
export{d_,f_};

//# debugId=9985D93F010EC2BC64756E2164756E21
//# sourceMappingURL=site-v0nbf584.js.map
