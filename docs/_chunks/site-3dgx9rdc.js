import{Je}from"./site-t2b1v858.js";import{A,k}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class d_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.motionType=this.registerDataInput("motionType",k,2)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setMotionType(this.motionType.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetPhysicsMotionTypeBlock"}}var i=!1;function f_(){if(i)return;i=!0,o("FlowGraphSetPhysicsMotionTypeBlock",d_)}
export{d_,f_};

//# debugId=45ABD124EA1B462964756E2164756E21
//# sourceMappingURL=site-3dgx9rdc.js.map
