import{Je}from"./site-cp2vp2rv.js";import{A,et}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class a_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.impulse=this.registerDataInput("impulse",et),this.location=this.registerDataInput("location",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let s=this.impulse.getValue(t),l=this.location.getValue(t);e.applyImpulse(s,l),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyImpulseBlock"}}var i=!1;function l_(){if(i)return;i=!0,o("FlowGraphApplyImpulseBlock",a_)}
export{a_,l_};

//# debugId=6495E5AAFEB5F4EC64756E2164756E21
//# sourceMappingURL=site-td05g859.js.map
