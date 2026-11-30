import{it}from"./site-1389mmzc.js";import{w,V}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class fm extends it{constructor(t){super(t);this.body=this.registerDataInput("body",w),this.motionType=this.registerDataInput("motionType",V,2)}_execute(t,r){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setMotionType(this.motionType.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetPhysicsMotionTypeBlock"}}var i=!1;function pm(){if(i)return;i=!0,o("FlowGraphSetPhysicsMotionTypeBlock",fm)}pm();
export{fm,pm};

//# debugId=CE84B9951077BA8564756E2164756E21
//# sourceMappingURL=site-6fts9zct.js.map
