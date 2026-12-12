import React, { Fragment, useEffect, useId, useRef, useState } from 'react';
import {getLines,getParcels,orderState,purchaseState,qty,suppliers} from './domain.js';
import {expectedInboundArrival,parcelInTransit} from './inbound-tracking.js';
import {inboundAction,parcelAction} from './shipping-workflow.js';
import {Button,CellDate,Chip,Field,FilterForm,Icon,LinkButton,Metrics,Muted,Panel,Select,Table,Tabs,Tag,match} from './ui.jsx';

const optionalInboundColumns=[
  {key:'due',label:'预计到货',cell:purchase=><CellDate value={expectedInboundArrival(purchase)}/>},
  {key:'owner',label:'采购员',cell:purchase=>purchase.owner},
];

function InboundColumnVisibility({visible,onChange}) {
  const [open,setOpen]=useState(false);
  const control=useRef(null);
  const menuId=useId();

  useEffect(()=>{
    if(!open)return;
    const closeOutside=event=>{if(!control.current?.contains(event.target))setOpen(false);};
    document.addEventListener('pointerdown',closeOutside);
    return ()=>document.removeEventListener('pointerdown',closeOutside);
  },[open]);

  const handleKey=event=>{
    if(event.key!=='Escape'||!open)return;
    event.preventDefault();
    setOpen(false);
    control.current.querySelector('button').focus();
  };

  return <div className="inbound-column-control" ref={control} onKeyDown={handleKey}>
    <Button icon="columns" aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(!open)}>
      显示列{visible.length>0&&' ('+visible.length+')'} <Icon name="down" size={14}/>
    </Button>
    <div className="inbound-column-menu" id={menuId} role="group" aria-label="可选列" hidden={!open}>
      <strong>可选列</strong>
      {optionalInboundColumns.map(({key,label})=><label key={key}>
        <input type="checkbox" checked={visible.includes(key)} onChange={event=>
          onChange(event.target.checked?[...visible,key]:visible.filter(column=>column!==key))
        }/>
        {label}
      </label>)}
      <Button quiet className="small" disabled={!visible.length} onClick={()=>onChange([])}>恢复默认</Button>
    </div>
  </div>;
}

export function InboundParcels({parcels,open}) {
  return parcels.map(parcel=>{
    const {label,...target}=parcelAction(parcel);
    const latest=parcel.trackingEvents?.at(-1);
    return <div className="linked-line" key={parcel.id}>
      <LinkButton onClick={()=>open({kind:'parcel',id:parcel.id})}>{parcel.tracking}</LinkButton>
      <span>{parcel.carrier} · {parcel.rows.length?qty(parcel.rows)+' 件':'件数待实收'}</span><Chip>{parcel.status}</Chip>
      <Muted>{latest&&latest.label!==parcel.status?latest.label+' · ':''}{latest?.at??parcel.at}</Muted>
      <Button className="small auto" onClick={()=>open(target)}>{label}</Button>
    </div>;
  });
}

export function Inbound({state,open,notify,routeQuery,routeSource}) {
  const initial={query:routeQuery,supplier:suppliers.find(s=>s.name===routeSource)?.name??'',status:''};
  const [draft,setDraft]=useState(initial),[filter,setFilter]=useState(initial),[expanded,setExpanded]=useState([]);
  const [visibleColumns,setVisibleColumns]=useState([]);
  const extraColumns=optionalInboundColumns.filter(column=>visibleColumns.includes(column.key));
  const columns=['供应商订单号','供应商','商品 / 关联订单','运单 / 包裹','收货状态','实收进度',...extraColumns.map(column=>column.label),'操作'];
  const parcels=getParcels(state);
  const lines=new Map(getLines(state).map(i=>[i.id,i]));
  const statuses=['待登记运单','物流追踪中','待实收','部分实收','已实收','实收有差异'];
  const statusMatch=(p,status)=>!status||
    (status==='物流追踪中'&&p.parcels.some(parcelInTransit))||
    (status==='待实收'&&p.parcels.some(parcel=>parcel.status==='待实收'))||
    (status==='已实收'&&p.parcels.some(parcel=>parcel.status==='已实收'))||
    purchaseState(p)===status;
  const toggleFilter=status=>{const value=filter.status===status?'':status;setDraft({...draft,status:value});setFilter({...filter,status:value});};
  const list=state.purchases.filter(po=>
    match(filter.query,po.external,po.supplier,po.parcels.map(p=>p.tracking),po.rows.flatMap(row=>[row.line,lines.get(row.line)?.name,lines.get(row.line)?.order.id]))&&
    (!filter.supplier||po.supplier===filter.supplier)&&statusMatch(po,filter.status));
  const set=(key,value)=>setDraft(prev=>({...prev,[key]:value}));
  return <>
    <Metrics items={[
      {label:'待登记运单',value:state.purchases.filter(p=>!p.parcels.length).length,unit:'笔采购',icon:'clipboard',tone:'gray',action:()=>toggleFilter('待登记运单'),active:filter.status==='待登记运单'},
      {label:'物流追踪中',value:parcels.filter(parcelInTransit).length,unit:'包裹',icon:'truck',tone:'blue',action:()=>toggleFilter('物流追踪中'),active:filter.status==='物流追踪中'},
      {label:'待实收质检',value:parcels.filter(p=>p.status==='待实收').length,unit:'包裹',icon:'inbound',tone:'amber',action:()=>toggleFilter('待实收'),active:filter.status==='待实收'},
      {label:'已实收入库',value:parcels.filter(p=>p.status==='已实收').length,unit:'包裹',icon:'packed',tone:'green',action:()=>toggleFilter('已实收'),active:filter.status==='已实收'},
    ]}/>
    <Panel>
      <FilterForm label="筛选来货" hint="登记运单后自动追踪，仓管按包裹实收" query="查询来货" count={list.length+' 笔供应商订单'}
        extra={<InboundColumnVisibility visible={visibleColumns} onChange={setVisibleColumns}/>}
        onSubmit={()=>setFilter(draft)} onReset={()=>{const v={query:'',supplier:'',status:''};setDraft(v);setFilter(v);setExpanded([]);}} refresh={()=>notify('来货列表已刷新')}>
        <Field label="供应商订单 / 运单号"><input placeholder="扫描或输入订单号、运单号" value={draft.query} onChange={e=>set('query',e.target.value)}/></Field>
        <Field label="供应商"><Select placeholder="全部供应商" options={suppliers.map(s=>s.name)} value={draft.supplier} onChange={e=>set('supplier',e.target.value)}/></Field>
        <Field label="收货状态"><Select placeholder="全部状态" options={statuses} value={draft.status} onChange={e=>set('status',e.target.value)}/></Field>
      </FilterForm>
      <Table width={820+90*extraColumns.length} columns={columns} label="供应商来货列表">
        {list.map(po=>{
          const openRow=expanded.includes(po.id), targets=[...new Set(po.rows.map(r=>lines.get(r.line)?.order.id))];
          const good=qty(po.parcels.filter(p=>p.status==='已实收').flatMap(p=>p.rows),'good');
          const {label,...target}=inboundAction(po,filter);
          return <Fragment key={po.id}><tr className={openRow?'expanded-row':''}>
            <td><div className="order-id-cell"><button type="button" className="row-toggle" aria-expanded={openRow} aria-label={(openRow?'收起':'展开')+' '+po.external} onClick={()=>setExpanded(prev=>openRow?prev.filter(id=>id!==po.id):[...prev,po.id])}><Icon name={openRow?'down':'right'}/></button>
              <LinkButton onClick={()=>open({kind:'purchase',id:po.id})}>{po.external}</LinkButton></div></td>
            <td>{po.supplier}</td><td><strong>{po.rows.length} 款 · {qty(po.rows)} 件</strong><Muted>{targets.join('、')}</Muted></td>
            <td>{po.parcels.length===1?<><LinkButton onClick={()=>open({kind:'parcel',id:po.parcels[0].id})}>{po.parcels[0].tracking}</LinkButton><Muted>{po.parcels[0].carrier}</Muted></>:po.parcels.length?<>{po.parcels.length} 个包裹<Muted>展开查看运单</Muted></>:<span className="muted">待登记</span>}</td>
            <td><Chip>{purchaseState(po)}</Chip></td>
            <td><strong>{good} / {qty(po.rows)} 件</strong><Muted>合格入库</Muted></td>
            {extraColumns.map(column=><td key={column.key}>{column.cell(po)}</td>)}<td><Button className="small" onClick={()=>open(target)}>{label}</Button></td>
          </tr>{openRow&&<tr><td colSpan={columns.length} className="nested-cell"><div className="nested-content">
            <div className="section-line"><strong>来货包裹</strong><Button className="small" onClick={()=>open({kind:'waybill',id:po.id})}>{po.parcels.length?'追加来货运单':'登记来货运单'}</Button></div>
            {po.parcels.length?<InboundParcels parcels={po.parcels} open={open}/>:<p className="muted">暂无包裹，等待采购员登记。</p>}
          </div></td></tr>}</Fragment>;
        })}
      </Table>
    </Panel>
  </>;
}

export function Outbound({state,open,routeQuery,go}) {
  const [query,setQuery]=useState(routeQuery),[tab,setTab]=useState('全部');
  const all=state.orders.map(order=>({order,out:state.outbound.find(o=>o.order===order.id),status:orderState(state,order)}));
  const filters=['全部','待齐套','需处理','待打包','待发货','已寄出','已签收'];
  const viewStatus=row=>filters.includes(row.status)?row.status:'待齐套';
  const filtered=all.filter(({order,out})=>match(query,order.id,order.buyer,order.recipient,order.items.map(i=>i.name),out?.tracking));
  const list=filtered.filter(row=>tab==='全部'||viewStatus(row)===tab);
  return <Panel>
    <Tabs value={tab} onChange={setTab} items={filters.map(key=>[key,filtered.filter(r=>key==='全部'||viewStatus(r)===key).length])}/>
    <div className="compact-filters"><Field label="订单 / 用户运单"><input placeholder="输入客户订单号、商品或运单号" value={query} onChange={e=>setQuery(e.target.value)}/></Field></div>
    <Table width={900} columns={['客户订单号','收件人','合格齐套','订单库位','发货状态','用户运单','操作']} label="用户发货列表">
      {list.map(row=>{
        const {order,out}=row, good=qty(order.items,'received'), total=qty(order.items);
        const status=viewStatus(row);
        const missing=order.items.filter(i=>i.received<i.qty);
        const addressReview=state.adjustments.some(c=>c.order===order.id&&c.status==='待审核');
        const actions={
          待齐套:['查看缺件',()=>go('locations',order.id)],
          需处理:addressReview?['审核改址',()=>go('order-changes',order.id)]:['查看来货异常',()=>go('in-issues',order.id)],
          待打包:['开始打包',()=>open({kind:'pack',id:order.id})],
          待发货:['登记用户运单',()=>open({kind:'ship',id:out.id})],
        };
        const [label,action]=actions[status]??['查看发货单',()=>open({kind:'outbound',id:out.id})];
        return <tr key={order.id}>
          <td><LinkButton onClick={()=>open({kind:'order',id:order.id})}>{order.id}</LinkButton><Muted>{order.buyer} · {order.source}</Muted></td>
          <td>{order.recipient}<Muted>{order.address}</Muted></td>
          <td><strong>{good} / {total} 件</strong><Muted>{missing.length?missing.map(i=>i.name+' '+(i.qty-i.received)+' 件').join('、'):'全部商品合格'}</Muted></td>
          <td>{[...new Set(order.items.flatMap(i=>i.lot.map(l=>l.location)))].join(' / ')||'—'}</td>
          <td><Chip>{status}</Chip>{status==='需处理'&&<Muted>{addressReview?'地址变更待审核':'来货异常未关闭'}</Muted>}</td>
          <td>{out?.tracking?<><LinkButton onClick={()=>open({kind:'outbound',id:out.id})}>{out.tracking}</LinkButton><Muted>{out.carrier}</Muted></>:<span className="muted">—</span>}</td>
          <td><Button className="small" primary={status==='待打包'||status==='待发货'} onClick={action}>{label}</Button></td>
        </tr>;
      })}
    </Table>
  </Panel>;
}

export function Issues({state,open,mode,routeQuery}) {
  const [query,setQuery]=useState(routeQuery),[tab,setTab]=useState('处理中');
  const lines=getLines(state);
  const blocked=mode==='order'?lines.filter(i=>i.blocked).map(i=>({id:i.id,order:i.order.id,type:'生产资料待复核',note:i.blocked,owner:i.order.owner,at:i.order.date,status:'待处理',line:i.id,scope:'采购'})):[];
  const list=[...blocked,...state.issues.filter(i=>mode==='order'||i.scope===(mode==='inbound'?'收发货':'售后'))].filter(i=>match(query,i.id,i.order,i.note,i.type,lines.find(l=>l.id===i.line)?.name));
  const group=key=>list.filter(i=>key==='全部'||(key==='已关闭')===(i.status==='已关闭'));
  return <Panel><Tabs items={['处理中','已关闭','全部'].map(key=>[key,group(key).length])} value={tab} onChange={setTab}/>
    <div className="compact-filters"><Field label="工单 / 订单"><input placeholder="输入订单号、工单号或异常原因" value={query} onChange={e=>setQuery(e.target.value)}/></Field>{mode==='after'&&<Button primary className="auto" icon="return" onClick={()=>open({kind:'after-new'})}>登记售后</Button>}</div>
    <Table width={850} columns={['工单 / 异常类型','客户订单','异常说明','处理状态','负责人','登记时间','操作']} label="异常工单列表">
      {group(tab).map(i=><tr key={i.id}>
        <td><strong>{i.type}</strong><Muted>{i.id}</Muted></td><td><LinkButton onClick={()=>open({kind:'order',id:i.order,line:i.line})}>{i.order}</LinkButton></td>
        <td>{i.note}{i.missing>0&&<Muted>待补 {i.missing} 件</Muted>}</td><td><Chip>{i.status}</Chip></td><td>{i.owner}</td><td><CellDate value={i.at}/></td>
        <td><Button className="small" onClick={()=>open({kind:i.scope==='采购'?'review':'issue',id:i.id})}>查看处理</Button></td>
      </tr>)}
    </Table></Panel>;
}
