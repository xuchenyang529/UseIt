import React, { useState,Fragment } from 'react';
import { getParcels,lineState,nextStep,orderState,parcelRelatesToLines,qty } from './domain.js';
import { Button,CellDate,Chip,Details,Field,FilterForm,Icon,LinkButton,Metrics,Muted,Panel,PanelTitle,Select,Table,match,money } from './ui.jsx';

const empty={query:'',product:'',source:'',status:'',supplier:'',tracking:''};
const orderColumns=['订单 / 客户','收件人','商品','已采购','已到货','创建时间','操作'];
export function Orders({state,go,open,notify,routeQuery,routeSource}) {
  const initial={...empty,query:routeQuery,source:routeSource};
  const [draft,setDraft]=useState(initial),[filters,setFilters]=useState(initial),[expanded,setExpanded]=useState([]);
  const set=(key,value)=>setDraft(prev=>({...prev,[key]:value}));
  const hasStatus=(o,status)=>orderState(state,o)===status;
  const parcels=getParcels(state);
  const purchasedByLine=new Map();
  for (const purchase of state.purchases) {
    for (const row of purchase.rows) {
      purchasedByLine.set(row.line,(purchasedByLine.get(row.line)??0)+row.qty);
    }
  }
  const orderQueries=filters.query.split('、').map(query=>query.trim()).filter(Boolean);
  const filtered=state.orders.filter(o=>{
    const linked=state.purchases.filter(po=>po.rows.some(r=>o.items.some(i=>i.id===r.line)));
    const waybills=parcels.filter(p=>parcelRelatesToLines(p,o.items.map(i=>i.id))).map(p=>p.tracking);
    return (!orderQueries.length||orderQueries.some(query=>match(query,o.id,o.buyer,o.recipient,o.phone)))&&match(filters.product,o.items.map(i=>i.name))&&
      match(filters.source,o.source)&&(!filters.status||hasStatus(o,filters.status))&&
      (!filters.supplier.trim()||match(filters.supplier,linked.flatMap(po=>[po.external,po.supplier])))&&
      (!filters.tracking.trim()||match(filters.tracking,waybills,state.outbound.find(out=>out.order===o.id)?.tracking));
  });
  const filterStatus=status=>{const value=filters.status===status?'':status;set('status',value);setFilters({...filters,status:value});};
  const action=(order)=> {
    const [,page]=nextStep(state,order);
    if (page==='inbound') {
      const pack=parcels.find(p=>p.status==='待实收'&&parcelRelatesToLines(p,order.items.map(i=>i.id)));
      if(pack){open({kind:'parcel',id:pack.id});return;}
    }
    go(page,order.id);
  };
  return <>
    <Metrics items={[
      { label:'全部订单',value:state.orders.length,icon:'orders',active:!filters.status,action:()=>{setDraft({...draft,status:''});setFilters({...filters,status:''});} },
      { label:'待接单',value:state.orders.filter(o=>hasStatus(o,'待接单')).length,icon:'clipboard',tone:'amber',active:filters.status==='待接单',action:()=>filterStatus('待接单') },
      { label:'制作中',value:state.orders.filter(o=>hasStatus(o,'制作中')).length,icon:'box',tone:'blue',active:filters.status==='制作中',action:()=>filterStatus('制作中') },
      { label:'待打包',value:state.orders.filter(o=>hasStatus(o,'待打包')).length,icon:'packed',tone:'green',active:filters.status==='待打包',action:()=>filterStatus('待打包') },
    ]}/>
    <Panel>
      <FilterForm label="筛选订单" hint="文本字段支持模糊查询，多项条件同时生效" query="查询订单" count={filtered.length+' 个订单'} onSubmit={()=>setFilters(draft)} onReset={()=>{setDraft(empty);setFilters(empty);setExpanded([]);}} refresh={()=>notify('订单列表已刷新')}>
        <Field label="订单状态"><Select options={['待接单','制作中','需处理','待打包','待发货','已寄出','已签收']} placeholder="全部状态" value={draft.status} onChange={e=>set('status',e.target.value)}/></Field>
        <Field label="订单来源"><input type="search" placeholder="输入来源关键词" value={draft.source} onChange={e=>set('source',e.target.value)}/></Field>
        <Field label="订单 / 客户"><input type="search" placeholder="订单号、客户名或手机号" value={draft.query} onChange={e=>set('query',e.target.value)}/></Field>
        <Field label="商品名称"><input type="search" placeholder="输入商品名称关键词" value={draft.product} onChange={e=>set('product',e.target.value)}/></Field>
        <Field label="供应商 / 供应商订单号"><input type="search" placeholder="输入商家名称或供应商订单号" value={draft.supplier} onChange={e=>set('supplier',e.target.value)}/></Field>
        <Field label="快递单号"><input type="search" placeholder="来货或发给用户的运单号" value={draft.tracking} onChange={e=>set('tracking',e.target.value)}/></Field>
      </FilterForm>
      <Table width={770} columns={orderColumns} label="客户订单列表">
        {filtered.map(order=>{
          const status=orderState(state,order),openRow=expanded.includes(order.id),complete=order.items.filter(i=>i.received===i.qty).length;
          const totalQty=qty(order.items);
          const purchased=order.items.reduce((total,item)=>total+Math.min(item.qty,purchasedByLine.get(item.id)??0),0);
          const arrived=order.items.filter(item=>!item.sku).reduce((total,item)=>
            total+Math.min(item.qty,(item.received??0)+(item.rejected??0)),0);
          return <Fragment key={order.id}><tr className={openRow?'expanded-row':''}>
            <td><div className="order-id-cell"><button type="button" className="row-toggle" aria-label={(openRow?'收起':'展开')+' '+order.id} aria-expanded={openRow} onClick={()=>setExpanded(prev=>openRow?prev.filter(id=>id!==order.id):[...prev,order.id])}><Icon name={openRow?'down':'right'} size={16}/></button>
              <div><LinkButton onClick={()=>open({kind:'order',id:order.id})}>{order.id}</LinkButton><Muted>{order.buyer} · {money(order.price)}</Muted>
                <div className="order-status"><Chip>{status}</Chip></div>
                <div className="segments" aria-label={complete+' 款已齐套'}>{order.items.map(i=><span key={i.id} style={{background:lineState(state,i)==='已齐套'?'var(--green-fill)':lineState(state,i)==='已采购'?'var(--orange-fill)':'var(--segment-gray)'}}/>)}</div>
                <Muted>{complete}/{order.items.length} 款齐套</Muted>
              </div>
            </div></td>
            <td><span>{order.recipient}</span><Muted>{order.address}<br/>{order.region} · {order.phone}</Muted></td>
            <td><strong className="product-list">{order.items.map(i=>i.name+' × '+i.qty).join('；')}</strong><Muted>{order.items.length} 款 · {totalQty} 件</Muted></td>
            <td><strong>{purchased}/{totalQty}</strong></td>
            <td><strong>{arrived}/{totalQty}</strong></td>
            <td><CellDate value={order.date}/></td>
            <td><Button className="small" onClick={()=>action(order)}>操作</Button></td>
          </tr>{openRow&&<tr><td colSpan={orderColumns.length} className="nested-cell"><div className="nested-content">
            <PanelTitle aside={<Button className="small" icon="arrow" onClick={()=>open({kind:'order',id:order.id})}>查看订单详情</Button>}>商品履约明细</PanelTitle>
            <div className="inline-grid">{order.items.map(i=><div key={i.id} className="inline-card">
              <div><LinkButton onClick={()=>open({kind:'order',id:order.id,line:i.id})}>{i.name}</LinkButton>
              <Muted>{i.received}/{i.qty} 件合格 · {i.lot.map(l=>l.location).join(' / ')||'待入库'}</Muted></div><Chip>{lineState(state,i)}</Chip>
            </div>)}</div>
          </div></td></tr>}</Fragment>;
        })}
      </Table>
    </Panel>
  </>;
}

export function OrderDetail({state,id,line,open,go,close}) {
  const order=state.orders.find(o=>o.id===id);
  const [lineId,setLine]=useState(line||order.items[0].id);
  const [filter,setFilter]=useState('');
  const item=order.items.find(i=>i.id===lineId);
  const out=state.outbound.find(o=>o.order===id);
  const purchase=state.purchases.filter(p=>p.rows.some(r=>r.line===item.id));
  const parcels=getParcels(state).filter(p=>p.rows.some(r=>r.line===item.id));
  const relatedIssues=state.issues.filter(i=>i.order===id);
  const [action,page]=nextStep(state,order);
  const stocked=order.items.filter(i=>i.received===i.qty).length;
  const proc=order.items.filter(i=>['已齐套','已采购'].includes(lineState(state,i))).length;
  const all=order.items.length;
  const stages=[
    ['用户下单',order.date.slice(5),true],
    ['商品采购',proc+'/'+all+' 款已准备',proc===all],
    ['库房收货',stocked+'/'+all+' 款齐套',stocked===all],
    ['打包发货',out?.status||'待完成',!!out?.shippedAt],
    ['用户收货',out?.deliveredAt?.slice(5)||'待完成',!!out?.deliveredAt],
  ];
  const active=stages.findIndex(stage=>!stage[2]);
  return <>
    <div className="dialog-body order-detail">
      <ol className="stepper">{stages.map(([label,info,done],index)=><li key={label} className={done?'done':index===active?'current':''}><span>{done?<Icon name="check" size={14}/>:index+1}</span><strong>{label}</strong><small>{info}</small></li>)}</ol>
      <div className="detail-meta"><Details items={ [['订单号',order.id],['来源',order.source],['订单状态',<Chip>{orderState(state,order)}</Chip>],['支付状态',<Chip>已支付</Chip>],['物流状态',out?.status||'待发货'],['售后状态',relatedIssues.some(i=>i.scope==='售后'&&i.status!=='已关闭')?'处理中':'—']] }/></div>
      <Panel className="detail-card"><PanelTitle>价格与收件信息</PanelTitle><Details items={ [['整单实付',<strong>{money(order.price)}</strong>],['客户 / 收件人',order.buyer+' / '+order.recipient],['收件地址',order.address],['负责人',order.owner]] }/></Panel>
      <div className="order-detail-grid">
        <Panel className="detail-card detail-items"><PanelTitle>订单制品 <span className="muted">{all} 款</span></PanelTitle>
          <Select aria-label="制品状态" placeholder="全部状态" options={['可采购','待复核','已采购','已齐套']} value={filter} onChange={e=>setFilter(e.target.value)}/>
          <div className="detail-item-list">{order.items.filter(i=>!filter||lineState(state,i)===filter).map(i=><button type="button" className={'detail-item '+(i.id===lineId?'selected':'')} key={i.id} onClick={()=>setLine(i.id)}><span><strong>{i.name} × {i.qty}</strong><small>{lineState(state,i)} · {i.lot.map(l=>l.location).join(' / ')||'待入库'}</small></span></button>)}</div>
        </Panel>
        <div className="detail-stack">
          <Panel className="detail-card"><PanelTitle>商品信息</PanelTitle><Details items={ [['商品名称',item.name],['制品',item.category],['数量',item.qty+' 件'],['规格',item.spec]] }/></Panel>
          <Panel className="detail-card"><PanelTitle>生产文件</PanelTitle><Details items={ [['文件版本',item.version?'V'+item.version:'待生成'],['当前节点',item.blocked|| (item.sends.length?'已发包':item.downloaded?'已下载 · 待发':'待下载')]] }/><div className="detail-actions"><Button className="small" icon="file" onClick={()=>open({kind:'product',id:item.id})}>查看生产资料</Button></div></Panel>
          <Panel className="detail-card"><PanelTitle>供应商采购</PanelTitle>{purchase.length?purchase.map(p=><div className="linked-line" key={p.id}><strong>{p.supplier}</strong><LinkButton onClick={()=>open({kind:'purchase',id:p.id})}>{p.external}</LinkButton></div>):<p className="muted">{item.sku?'Shop 现货，已按订单占用。':'等待采购登记。'}</p>}</Panel>
          <Panel className="detail-card"><PanelTitle>收货与库位</PanelTitle><Details items={ [['合格件数',item.received+' / '+item.qty+' 件'],['不良隔离',item.rejected+' 件'],['占用库位',item.lot.map(l=>l.location+' × '+l.qty).join('、')||'—']] }/>{parcels.map(p=><div className="linked-line" key={p.id}><LinkButton onClick={()=>open({kind:'parcel',id:p.id})}>{p.tracking}</LinkButton><Chip>{p.status}</Chip></div>)}</Panel>
        </div>
      </div>
    </div>
    <footer className="dialog-foot"><div className="actions"><Button icon="return" onClick={()=>open({kind:'after-new',id})}>登记售后</Button>{!out&&<Button onClick={()=>open({kind:'address-request',id})}>申请改址</Button>}</div><div className="actions"><Button onClick={close}>关闭</Button><Button primary icon="arrow" onClick={()=>go(page,id)}>{action}</Button></div></footer>
  </>;
}


export function OrderChanges({state,open,routeQuery}) {
  const [query,setQuery]=useState(routeQuery);
  const changes=state.adjustments.filter(c=>match(query,c.order,c.id,c.from,c.to,c.note));
  return <Panel><div className="compact-filters"><Field label="订单 / 变更申请"><input placeholder="输入订单号、申请号或地址" value={query} onChange={e=>setQuery(e.target.value)}/></Field>
    <Button className="auto" primary icon="clipboard" onClick={()=>open({kind:'address-request'})}>申请改址</Button></div>
    <Table width={790} columns={['申请 / 订单','原地址','申请地址','原因','审核状态','发起时间','操作']} empty="暂无改址申请">
      {changes.map(c=><tr key={c.id}><td><strong>{c.id}</strong><Muted><LinkButton onClick={()=>open({kind:'order',id:c.order})}>{c.order}</LinkButton></Muted></td><td>{c.from}</td><td>{c.to}</td><td>{c.note}</td>
        <td><Chip>{c.status}</Chip>{c.result&&<Muted>{c.result}</Muted>}</td><td><CellDate value={c.at}/></td><td>{c.status==='待审核'?<Button className="small" onClick={()=>open({kind:'address-review',id:c.id})}>审核改址</Button>:'—'}</td></tr>)}
    </Table>
  </Panel>;
}
