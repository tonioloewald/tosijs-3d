import{Je}from"./site-t2b1v858.js";import{A,et}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class o_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.impulse=this.registerDataInput("impulse",et),this.location=this.registerDataInput("location",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let s=this.impulse.getValue(t),l=this.location.getValue(t);e.applyImpulse(s,l),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyImpulseBlock"}}var i=!1;function a_(){if(i)return;i=!0,o("FlowGraphApplyImpulseBlock",o_)}
export{o_,a_};

//# debugId=5241BE082F8E017464756E2164756E21
//# sourceMappingURL=site-g2dqatry.js.map
