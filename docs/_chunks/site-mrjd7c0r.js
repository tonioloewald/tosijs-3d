import{Ce}from"./site-dpg3ymfr.js";import{A,k,et}from"./site-jx43j13x.js";import{o}from"./site-j0e6vwbt.js";class v_ extends Ce{constructor(s){super(s);this.body=this.registerDataInput("body",A),this.mass=this.registerDataOutput("mass",k),this.centerOfMass=this.registerDataOutput("centerOfMass",et),this.inertia=this.registerDataOutput("inertia",et)}_updateOutputs(s){let t=this.body.getValue(s);if(!t)return;let e=t.getMassProperties();if(e.mass!==void 0)this.mass.setValue(e.mass,s);if(e.centerOfMass)this.centerOfMass.setValue(e.centerOfMass,s);if(e.inertia)this.inertia.setValue(e.inertia,s)}getClassName(){return"FlowGraphGetPhysicsMassPropertiesBlock"}}var r=!1;function S_(){if(r)return;r=!0,o("FlowGraphGetPhysicsMassPropertiesBlock",v_)}
export{v_,S_};

//# debugId=C56B7D9B7DCE13D564756E2164756E21
//# sourceMappingURL=site-mrjd7c0r.js.map
