import{Je}from"./site-t2b1v858.js";import{A,et}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class u_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setAngularVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetAngularVelocityBlock"}}var i=!1;function h_(){if(i)return;i=!0,o("FlowGraphSetAngularVelocityBlock",u_)}
export{u_,h_};

//# debugId=C0C88C86BD9F9ECF64756E2164756E21
//# sourceMappingURL=site-kzf4k8wc.js.map
