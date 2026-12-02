import{Je}from"./site-t2b1v858.js";import{A,et}from"./site-7nm6573s.js";import{o}from"./site-56zt7q5q.js";class s_ extends Je{constructor(t){super(t);this.body=this.registerDataInput("body",A),this.force=this.registerDataInput("force",et),this.location=this.registerDataInput("location",et)}_execute(t,a){let e=this.body.getValue(t);if(!e){this._reportError(t,"No physics body provided"),this.out._activateSignal(t);return}let i=this.force.getValue(t),s=this.location.getValue(t);e.applyForce(i,s),this.out._activateSignal(t)}getClassName(){return"FlowGraphApplyForceBlock"}}var r=!1;function n_(){if(r)return;r=!0,o("FlowGraphApplyForceBlock",s_)}
export{s_,n_};

//# debugId=B7627299EE07E51364756E2164756E21
//# sourceMappingURL=site-rssff533.js.map
