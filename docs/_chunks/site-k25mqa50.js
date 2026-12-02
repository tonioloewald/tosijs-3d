import{Ce}from"./site-t2b1v858.js";import{A,_i}from"./site-7nm6573s.js";function Bm(e,c){let t=c;while(t){let r=e.getObjectReference(t,"nodes");if(r?.startsWith("/nodes/"))return r;t=t.parent}return""}class pw extends Ce{constructor(e){super(e);this.object=this.registerDataInput("object",A),this.value=this.registerDataOutput("value",_i,"")}_updateOutputs(e){this.value.setValue(Bm(e,this.object.getValue(e)),e)}getClassName(){return"FlowGraphObjectReferenceBlock"}}
export{Bm,pw};

//# debugId=87D9793BD49B109664756E2164756E21
//# sourceMappingURL=site-k25mqa50.js.map
