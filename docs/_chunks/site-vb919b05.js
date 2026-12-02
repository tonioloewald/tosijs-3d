import{Ce}from"./site-t2b1v858.js";import{A,k,et}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class x_ extends Ce{constructor(s){super(s);this.body=this.registerDataInput("body",A),this.mass=this.registerDataOutput("mass",k),this.centerOfMass=this.registerDataOutput("centerOfMass",et),this.inertia=this.registerDataOutput("inertia",et)}_updateOutputs(s){let t=this.body.getValue(s);if(!t)return;let e=t.getMassProperties();if(e.mass!==void 0)this.mass.setValue(e.mass,s);if(e.centerOfMass)this.centerOfMass.setValue(e.centerOfMass,s);if(e.inertia)this.inertia.setValue(e.inertia,s)}getClassName(){return"FlowGraphGetPhysicsMassPropertiesBlock"}}var r=!1;function b_(){if(r)return;r=!0,o("FlowGraphGetPhysicsMassPropertiesBlock",x_)}
export{x_,b_};

//# debugId=998372997C1345C964756E2164756E21
//# sourceMappingURL=site-vb919b05.js.map
