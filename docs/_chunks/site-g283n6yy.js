import{Je}from"./site-7g1e6stt.js";import{E,et}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class u_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",E),this.velocity=this.registerDataInput("velocity",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setLinearVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetLinearVelocityBlock"}}var i=!1;function h_(){if(i)return;i=!0,o("FlowGraphSetLinearVelocityBlock",u_)}
export{u_,h_};

//# debugId=D9113A81FFAD2C2364756E2164756E21
//# sourceMappingURL=site-g283n6yy.js.map
