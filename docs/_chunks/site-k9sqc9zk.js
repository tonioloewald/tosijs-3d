import{Je}from"./site-dpg3ymfr.js";import{A,k}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class p_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.motionType=this.registerDataInput("motionType",k,2)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setMotionType(this.motionType.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetPhysicsMotionTypeBlock"}}var i=!1;function m_(){if(i)return;i=!0,o("FlowGraphSetPhysicsMotionTypeBlock",p_)}
export{p_,m_};

//# debugId=AA8EC405A868776464756E2164756E21
//# sourceMappingURL=site-k9sqc9zk.js.map
