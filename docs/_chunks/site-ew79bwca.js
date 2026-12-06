import{Je}from"./site-dpg3ymfr.js";import{A,et}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class l_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.impulse=this.registerDataInput("impulse",et),this.location=this.registerDataInput("location",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let s=this.impulse.getValue(t),l=this.location.getValue(t);e.applyImpulse(s,l),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyImpulseBlock"}}var i=!1;function c_(){if(i)return;i=!0,o("FlowGraphApplyImpulseBlock",l_)}
export{l_,c_};

//# debugId=CC58386D0758C43864756E2164756E21
//# sourceMappingURL=site-ew79bwca.js.map
