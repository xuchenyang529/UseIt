import React, {useEffect,useRef,useState} from 'react';
import logo from './assets/useit-mark.svg';
import {addFulfillmentSamples,apply,initialState} from './domain.js';
import {advanceInboundTracking} from './inbound-tracking.js';
import {migratePurchaseNumbers} from './supplier-orders.js';
import {allPages,navigation,descriptions} from './navigation.js';
import {OrderChanges,Orders} from './Orders.jsx';
import {SupplierList} from './Procurement.jsx';
import {ApprovedWorkbench} from './approved-procurement/Workbench.jsx';
import {Inbound,Issues,Outbound} from './Shipping.jsx';
import {Bins,Inventory,Ledger} from './Warehouse.jsx';
import {Overview,System} from './Overview.jsx';
import {Overlay} from './Dialogs.jsx';
import {Button,Icon} from './ui.jsx';

const storageKey='useit-integrated-fulfillment-v1';
const routes=new Map(allPages);
const replacedRoutes=new Map([['proc-shop','proc-pool'],['proc-records','inbound']]);
const groupFor=page=>navigation.find(group=>group.pages.some(([key])=>key===page));
function readRoute() {
  const [pagePart,search='']=window.location.hash.slice(1).split('?');
  const params=new URLSearchParams(search);
  const page=replacedRoutes.get(pagePart)??pagePart;
  return {page:routes.has(page)?page:'orders',query:params.get('q')||'',source:params.get('source')||''};
}
const pathOf=(page,query='',source='')=>{
  const params=new URLSearchParams();
  if(query)params.set('q',query);
  if(source)params.set('source',source);
  return '#'+page+(params.size?'?'+params:'');
};
function persisted() {
  try { const content=localStorage.getItem(storageKey);if(content)return addFulfillmentSamples(migratePurchaseNumbers(JSON.parse(content))); } catch {}
  return initialState();
}
function Workspace({page,state,go,open,notify,routeQuery,routeSource,readState,commit}) {
  const props={state,go,open,notify,routeQuery,routeSource};
  switch (page) {
    case 'overview': return <Overview {...props}/>;
    case 'sources': return <Overview {...props} sourceOnly/>;
    case 'orders': return <Orders {...props}/>;
    case 'order-changes': return <OrderChanges {...props}/>;
    case 'order-exceptions': return <Issues {...props} mode="order"/>;
    case 'proc-pool': return <ApprovedWorkbench routeQuery={routeQuery} routeSource={routeSource} go={go} readState={readState} commit={commit} notify={notify}/>;
    case 'suppliers': return <SupplierList {...props}/>;
    case 'inbound': return <Inbound {...props}/>;
    case 'outbound': return <Outbound {...props}/>;
    case 'in-issues': return <Issues {...props} mode="inbound"/>;
    case 'stock': return <Inventory {...props}/>;
    case 'locations': return <Bins {...props}/>;
    case 'ledger': return <Ledger {...props}/>;
    case 'after': return <Issues {...props} mode="after"/>;
    case 'systems': return <System {...props}/>;
    case 'rules': return <System {...props} rules/>;
    default:return null;
  }
}

export function App() {
  const [state,setState]=useState(()=>advanceInboundTracking(persisted())), [route,setRoute]=useState(readRoute),[layers,setLayers]=useState([]);
  const [toast,setToast]=useState(''),[menu,setMenu]=useState(false);
  const latest=useRef(state), timer=useRef(null), differentTab=useRef(false);
  useEffect(()=>{
    const sync=()=>{setRoute(readRoute());setLayers([]);setMenu(false);};
    const onStorage=event=>{if(event.key===storageKey)differentTab.current=true;};
    window.addEventListener('hashchange',sync);window.addEventListener('storage',onStorage);
    return ()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('storage',onStorage);clearTimeout(timer.current);};
  },[]);
  useEffect(()=>{
    const updateTracking=()=>{
      if(differentTab.current) return;
      const updated=advanceInboundTracking(latest.current);
      if(updated===latest.current) return;
      latest.current=updated;
      setState(updated);
    };
    const interval=window.setInterval(updateTracking,1000);
    document.addEventListener('visibilitychange',updateTracking);
    return ()=>{
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange',updateTracking);
    };
  },[]);
  const notify=message=>{clearTimeout(timer.current);setToast(message);timer.current=setTimeout(()=>setToast(''),3800);};
  const go=(page,query='',source='')=>{
    const path=pathOf(page,query,source);
    if(window.location.hash!==path) window.history.pushState(null,'',path);
    setRoute({page,query,source});setLayers([]);setMenu(false);window.scrollTo(0,0);
  };
  const jump=(event,page)=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();go(page);
  };
  const open=(layer,{replace=false}={})=>setLayers(prev=>{
    const existing=prev.findIndex(l=>l.kind===layer.kind&&l.id===layer.id&&l.line===layer.line);
    if(existing>=0)return [...prev.slice(0,existing),layer];
    return [...(replace?prev.slice(0,-1):prev),layer];
  });
  const close=()=>setLayers([]);
  const save=value=>{
    try{localStorage.setItem(storageKey,JSON.stringify(value));}
    catch{throw new Error('浏览器无法保存演练数据，请确认本机存储可用。');}
    latest.current=value;setState(value);
  };
  const commit=(type,payload)=>{
    if(differentTab.current)throw Error('另一标签页已更新演练数据，请刷新页面后重试。');
    const updated=apply(advanceInboundTracking(latest.current),type,payload);
    save(updated);
    return updated;
  };
  const reset=()=>{try{save(initialState());differentTab.current=false;go('orders');notify('示例数据已重置');}catch(err){notify(err.message);}};
  const page=route.page, group=groupFor(page), sub=routes.get(page), layer=layers.at(-1);
  return <div className="app-shell">
    <a className="skip-link" href="#workspace" onClick={e=>{e.preventDefault();document.getElementById('workspace').focus();}}>跳到主内容</a>
    {menu&&<button className="mobile-shade" aria-label="关闭导航" onClick={()=>setMenu(false)}/>}
    <aside className={'sidebar '+(menu?'open':'')}>
      <a className="brand" href="#orders" onClick={e=>jump(e,'orders')}><img src={logo} width="31" height="31" alt=""/><strong>UseIt <span>Admin</span></strong></a>
      <nav aria-label="后台导航" className="side-nav">
        <div className="nav-label">实物履约</div>
        {navigation.map(section=>{
          const active=section.id===group.id, first=section.pages[0][0];
          return <div className="nav-group" key={section.id}>
            <a className={'nav-main '+(active?'active':'')} href={pathOf(first)} onClick={e=>jump(e,first)} aria-current={active&&section.pages.length===1?'page':undefined}>
              <Icon name={section.icon} size={17}/><span>{section.title}</span>{section.pages.length>1&&<Icon name={active?'down':'right'} size={14} className="auto"/>}
            </a>
            {active&&section.pages.length>1&&<div className="nav-children">{section.pages.map(([key,name])=><a href={pathOf(key)} key={key} className={key===page?'active':''} aria-current={key===page?'page':undefined} onClick={e=>jump(e,key)}>{name}</a>)}</div>}
          </div>;
        })}
      </nav>
      <div className="side-bottom"><div className="workspace-emblem"><Icon name="warehouse"/></div><div><strong>实物履约工作区</strong><small>UseIt Studio</small></div></div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <Button className="mobile-menu" quiet icon="menu" aria-label="打开导航" onClick={()=>setMenu(true)}/>
        <div className="breadcrumbs"><span>实物履约</span><Icon name="right" size={13}/><strong>{group.title}</strong></div>
        <div className="top-actions"><span className="sample-indicator"><i/> 示例数据</span><span className="top-divider"/><Button className="sample-button" icon="help" onClick={()=>open({kind:'guide'})}>{page==='proc-pool'?'履约样单':'样单演示'}</Button></div>
      </header>
      <main id="workspace" className="main" tabIndex={-1}>
        <div className="page-head"><h1>{group.title}</h1><p>{descriptions[page]}</p></div>
        {group.pages.length>1&&<nav className="page-tabs" aria-label={group.title+'功能'}>{group.pages.map(([key,label])=><a href={pathOf(key)} className={key===page?'active':''} aria-current={key===page?'page':undefined} key={key} onClick={e=>jump(e,key)}>{label}</a>)}</nav>}
        <div className="page-body">
          <Workspace key={page+route.query+route.source} page={page} routeQuery={route.query} routeSource={route.source} state={state} go={go} open={open} notify={notify} readState={()=>latest.current} commit={commit}/>
        </div>
      </main>
    </div>
    {toast&&<div className="toast" role="status"><Icon name="check"/>{toast}<Button quiet icon="close" aria-label="关闭提示" onClick={()=>setToast('')}/></div>}
    {layer&&<Overlay key={layer.kind+String(layer.id)+String(layer.line)} layer={layer} state={state} open={open} close={close} onBack={layers.length>1?()=>setLayers(prev=>prev.slice(0,-1)):null}
      go={go} commit={commit} notify={notify} reset={reset}/>}
  </div>;
}
