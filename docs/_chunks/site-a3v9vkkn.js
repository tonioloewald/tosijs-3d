import{Ce}from"./site-cp2vp2rv.js";import{A,k,et}from"./site-tespse1k.js";import{o}from"./site-baf63hrx.js";class b_ extends Ce{constructor(s){super(s);this.body=this.registerDataInput("body",A),this.mass=this.registerDataOutput("mass",k),this.centerOfMass=this.registerDataOutput("centerOfMass",et),this.inertia=this.registerDataOutput("inertia",et)}_updateOutputs(s){let t=this.body.getValue(s);if(!t)return;let e=t.getMassProperties();if(e.mass!==void 0)this.mass.setValue(e.mass,s);if(e.centerOfMass)this.centerOfMass.setValue(e.centerOfMass,s);if(e.inertia)this.inertia.setValue(e.inertia,s)}getClassName(){return"FlowGraphGetPhysicsMassPropertiesBlock"}}var r=!1;function v_(){if(r)return;r=!0,o("FlowGraphGetPhysicsMassPropertiesBlock",b_)}
export{b_,v_};

//# debugId=CB3770609ECFC28964756E2164756E21
//# sourceMappingURL=site-a3v9vkkn.js.map
