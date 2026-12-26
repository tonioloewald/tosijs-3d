import{Je}from"./site-7g1e6stt.js";import{E,k}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class p_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",E),this.motionType=this.registerDataInput("motionType",k,2)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setMotionType(this.motionType.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetPhysicsMotionTypeBlock"}}var i=!1;function m_(){if(i)return;i=!0,o("FlowGraphSetPhysicsMotionTypeBlock",p_)}
export{p_,m_};

//# debugId=1C51550C62B9349364756E2164756E21
//# sourceMappingURL=site-0d2g5g8p.js.map
