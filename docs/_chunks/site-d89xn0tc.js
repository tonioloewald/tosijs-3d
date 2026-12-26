import{Ce}from"./site-7g1e6stt.js";import{E,k,et}from"./site-5xw92ewf.js";import{o}from"./site-cy120v48.js";class v_ extends Ce{constructor(s){super(s);this.body=this.registerDataInput("body",E),this.mass=this.registerDataOutput("mass",k),this.centerOfMass=this.registerDataOutput("centerOfMass",et),this.inertia=this.registerDataOutput("inertia",et)}_updateOutputs(s){let t=this.body.getValue(s);if(!t)return;let e=t.getMassProperties();if(e.mass!==void 0)this.mass.setValue(e.mass,s);if(e.centerOfMass)this.centerOfMass.setValue(e.centerOfMass,s);if(e.inertia)this.inertia.setValue(e.inertia,s)}getClassName(){return"FlowGraphGetPhysicsMassPropertiesBlock"}}var r=!1;function y_(){if(r)return;r=!0,o("FlowGraphGetPhysicsMassPropertiesBlock",v_)}
export{v_,y_};

//# debugId=0B6D5192B34062B564756E2164756E21
//# sourceMappingURL=site-d89xn0tc.js.map
