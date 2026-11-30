import{$e}from"./site-1389mmzc.js";import{w,V,mt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class bm extends $e{constructor(s){super(s);this.body=this.registerDataInput("body",w),this.mass=this.registerDataOutput("mass",V),this.centerOfMass=this.registerDataOutput("centerOfMass",mt),this.inertia=this.registerDataOutput("inertia",mt)}_updateOutputs(s){let t=this.body.getValue(s);if(!t)return;let e=t.getMassProperties();if(e.mass!==void 0)this.mass.setValue(e.mass,s);if(e.centerOfMass)this.centerOfMass.setValue(e.centerOfMass,s);if(e.inertia)this.inertia.setValue(e.inertia,s)}getClassName(){return"FlowGraphGetPhysicsMassPropertiesBlock"}}var r=!1;function vm(){if(r)return;r=!0,o("FlowGraphGetPhysicsMassPropertiesBlock",bm)}vm();
export{bm,vm};

//# debugId=9CA7326865BFC97B64756E2164756E21
//# sourceMappingURL=site-1kc3wk4e.js.map
