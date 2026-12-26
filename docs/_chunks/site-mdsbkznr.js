import{Je}from"./site-7g1e6stt.js";import{E,et}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class l_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",E),this.impulse=this.registerDataInput("impulse",et),this.location=this.registerDataInput("location",et)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let s=this.impulse.getValue(t),l=this.location.getValue(t);e.applyImpulse(s,l),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyImpulseBlock"}}var i=!1;function c_(){if(i)return;i=!0,o("FlowGraphApplyImpulseBlock",l_)}
export{l_,c_};

//# debugId=0E23B4B1EEE41FA764756E2164756E21
//# sourceMappingURL=site-mdsbkznr.js.map
