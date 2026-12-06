import{Je}from"./site-cp2vp2rv.js";import{A,et}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class c_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setLinearVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetLinearVelocityBlock"}}var i=!1;function u_(){if(i)return;i=!0,o("FlowGraphSetLinearVelocityBlock",c_)}
export{c_,u_};

//# debugId=9C79C40E774E67FE64756E2164756E21
//# sourceMappingURL=site-pyx77vkz.js.map
