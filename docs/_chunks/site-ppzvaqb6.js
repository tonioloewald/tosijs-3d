import{Je}from"./site-cp2vp2rv.js";import{A,k}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class f_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.motionType=this.registerDataInput("motionType",k,2)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setMotionType(this.motionType.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetPhysicsMotionTypeBlock"}}var i=!1;function p_(){if(i)return;i=!0,o("FlowGraphSetPhysicsMotionTypeBlock",f_)}
export{f_,p_};

//# debugId=69745F350A0152E864756E2164756E21
//# sourceMappingURL=site-ppzvaqb6.js.map
