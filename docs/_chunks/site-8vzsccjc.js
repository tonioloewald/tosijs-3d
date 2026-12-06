import{Je}from"./site-dpg3ymfr.js";import{A,et}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class d_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setAngularVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetAngularVelocityBlock"}}var i=!1;function f_(){if(i)return;i=!0,o("FlowGraphSetAngularVelocityBlock",d_)}
export{d_,f_};

//# debugId=4B28292B64BF067E64756E2164756E21
//# sourceMappingURL=site-8vzsccjc.js.map
