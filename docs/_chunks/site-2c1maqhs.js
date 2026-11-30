import{it}from"./site-1389mmzc.js";import{w,mt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class hm extends it{constructor(t){super(t);this.body=this.registerDataInput("body",w),this.velocity=this.registerDataInput("velocity",mt)}_execute(t,i){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}e.setAngularVelocity(this.velocity.getValue(t)),this.out._activateSignal(t)}getClassName(){return"FlowGraphSetAngularVelocityBlock"}}var r=!1;function dm(){if(r)return;r=!0,o("FlowGraphSetAngularVelocityBlock",hm)}dm();
export{hm,dm};

//# debugId=065633937680462D64756E2164756E21
//# sourceMappingURL=site-2c1maqhs.js.map
