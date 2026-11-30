import{it}from"./site-1389mmzc.js";import{Bt}from"./site-mzbp81g1.js";import{o}from"./site-v07t71z6.js";class qx extends it{constructor(e){super(e);this.config=e;for(let n in this.config.eventData){let t=this.config.eventData[n],i=typeof t.type==="string"?t.type:t.type?.typeName,r=typeof t.type?.serialize==="function"?t.type:Bt(i);t.type=r,this.registerDataInput(n,r,t.value)}}_execute(e){let n=this.config.eventId,t={};for(let i of this.dataInputs)t[i.name]=i.getValue(e);e.configuration.coordinator.notifyCustomEvent(n,t),this.out._activateSignal(e)}serialize(e={}){super.serialize(e);let n={};for(let t in this.config.eventData){let i=this.config.eventData[t];if(n[t]={type:i.type.typeName},i.value!==void 0)n[t].value=i.value}e.config.eventData=n}getClassName(){return"FlowGraphSendCustomEventBlock"}}var a=!1;function Zx(){if(a)return;a=!0,o("FlowGraphSendCustomEventBlock",qx)}Zx();
export{qx,Zx};

//# debugId=A2D9C798893A4A8F64756E2164756E21
//# sourceMappingURL=site-1j4z0bh4.js.map
