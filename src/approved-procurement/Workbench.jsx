import React, {useEffect,useRef} from 'react';
import {locations} from '../domain.js';
import {mountApprovedProcurement} from './approved-runtime.js';
import {parseProductTags,projectApprovedOrders} from './state.js';
import baseCss from './approved-base.css?raw';
import themeCss from './theme.css?raw';

const storageFields={
  'useit-procurement-quick-flow-v1':'orders',
  'useit-procurement-quick-drafts-v1':'drafts',
  'useit-procurement-quick-returned-v1':'returned',
};

export function ApprovedWorkbench({routeQuery,routeSource,go,readState,commit,notify}) {
  const element=useRef(null);
  const project=useRef({readState,commit,notify,go});
  project.current={readState,commit,notify,go};

  useEffect(()=>{
    const shadow=element.current.shadowRoot??element.current.attachShadow({mode:'open'});
    const stylesheet=document.createElement('style');
    stylesheet.textContent=baseCss+'\n'+themeCss;
    const container=document.createElement('div');
    shadow.replaceChildren(stylesheet,container);
    let resetIds=[];
    const save=(field,value)=>{
      const {readState,commit,notify}=project.current;
      if (!resetIds.length&&JSON.stringify(readState().approvedProcurement?.[field])===JSON.stringify(value)) return;
      try {
        if (field==='orders') {
          commit('approved-procurement-orders',{orders:value,resetIds});
          resetIds=[];
        } else {
          commit('approved-procurement-'+field,{value});
        }
      } catch (error) {
        notify(error.message);
        throw error;
      }
    };
    let dispose;
    const start=window.setTimeout(()=>{
      dispose=mountApprovedProcurement(container,{
        query:routeQuery,locations,parseTags:parseProductTags,
        itemId:routeSource==='purchase-item'?routeQuery:'',
        openOrders:(ids,query='')=>project.current.go('orders',ids.length?ids.join('、'):query),
        openPurchaseRecords:(reference,supplier)=>project.current.go('inbound',reference,supplier),
        initialOrders:seeds=>projectApprovedOrders(project.current.readState(),seeds),
        resetSamples:seeds=>{
          resetIds=seeds.map(order=>order.id);
          return projectApprovedOrders(project.current.readState(),seeds,true);
        },
        storage:{
          getItem(key) {
            const field=storageFields[key];
            const value=field&&project.current.readState().approvedProcurement?.[field];
            return value===undefined?null:JSON.stringify(value);
          },
          setItem(key,json) {
            const field=storageFields[key];
            if (field) save(field,JSON.parse(json));
          },
        },
      });
    },0);
    return ()=>{
      window.clearTimeout(start);
      if (dispose) queueMicrotask(dispose);
    };
  },[routeQuery,routeSource]);

  return <div className="approved-procurement" ref={element}/>;
}
