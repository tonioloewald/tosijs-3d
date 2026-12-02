import{Je}from"./site-t2b1v858.js";import{A,et}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class l_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setLinearVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetLinearVelocityBlock"}}var i=!1;function c_(){if(i)return;i=!0,o("FlowGraphSetLinearVelocityBlock",l_)}
export{l_,c_};

//# debugId=3DA481D80A8C02CA64756E2164756E21
//# sourceMappingURL=site-gh52p5j1.js.map
