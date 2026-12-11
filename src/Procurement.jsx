import React, { useState } from 'react';
import {getLines,lineState,purchaseState,qty,suppliers} from './domain.js';
import {groupShopProducts} from './procurement-products.js';
import {Button,CellDate,Chip,Field,LinkButton,Muted,Panel,ProductMark,Select,Table,Tag,match} from './ui.jsx';

export const procProgress = (state,item) => item.blocked?'待复核':lineState(state,item)==='已采购'||lineState(state,item)==='已齐套'?lineState(state,item):item.sends.at(-1)?.version===item.version?'已发包':item.downloaded===item.version?'已下载 · 待发':'未发包';

function ShopOrderLinks({orders, go}) {
  const [expanded,setExpanded]=useState(false);
  const visibleOrders=expanded?orders:orders.slice(0,3);
  return <>
    <Muted>{orders.length} 笔订单</Muted>
    <ul className="shop-order-links">{visibleOrders.map(({id,qty})=>
      <li key={id}><LinkButton onClick={()=>go('orders',id)}>{id}</LinkButton><span>{qty} 件</span></li>
    )}</ul>
    {orders.length>3&&<Button quiet className="small" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {expanded?'收起订单':'展开全部订单'}
    </Button>}
  </>;
}

export function ShopProducts({state,go,routeQuery}) {
  const [query,setQuery]=useState(routeQuery);
  const products=groupShopProducts(state.orders).filter(product=>
    match(query,product.name,product.sku,product.spec,product.orders.map(order=>order.id)));

  return <Panel>
    <div className="compact-filters">
      <Field label="商品 / SKU / 订单号"><input type="search" placeholder="输入商品名、SKU 或订单号" value={query} onChange={e=>setQuery(e.target.value)}/></Field>
    </div>
    <Table width={620} columns={['商品 / 规格','商品来源','关联订单','下单总件数']} label="Shop 商品汇总">
      {products.map(product=><tr key={product.key}>
        <td><div className="product-cell">
          <ProductMark category={product.category}/>
          <div><strong>{product.name}</strong><Muted>{product.spec}</Muted><Muted>{product.sku||'缺少 SKU'}</Muted></div>
        </div></td>
        <td><Tag>Shop</Tag></td>
        <td><ShopOrderLinks orders={product.orders} go={go}/></td>
        <td><strong>{product.total} 件</strong></td>
      </tr>)}
    </Table>
  </Panel>;
}

export function PurchaseRecords({state,open,routeQuery}) {
  const [query,setQuery]=useState(routeQuery),[supplier,setSupplier]=useState('');
  const orderByLine=new Map(getLines(state).map(item=>[item.id,item.order.id]));
  const list=state.purchases.filter(po=>!supplier||po.supplier===supplier).filter(po=>
    match(query,po.external,po.supplier,po.rows.flatMap(r=>[r.line,orderByLine.get(r.line)]),po.parcels.map(p=>p.tracking)));
  return <Panel><div className="compact-filters"><Field label="供应商订单号 / 客户订单号"><input placeholder="搜索供应商订单号或客户订单号" value={query} onChange={e=>setQuery(e.target.value)}/></Field><Field label="供应商"><Select value={supplier} onChange={e=>setSupplier(e.target.value)} placeholder="全部供应商" options={suppliers.map(s=>s.name)}/></Field></div>
    <Table width={840} columns={['供应商订单号','供应商','采购明细','跟进状态','承诺交期','关联包裹','采购员','操作']}>{list.map(po=><tr key={po.id}>
      <td><LinkButton onClick={()=>open({kind:'purchase',id:po.id})}>{po.external}</LinkButton></td><td>{po.supplier}</td><td>{po.rows.length} 款 · {qty(po.rows)} 件</td>
      <td><Chip>{po.confirmedAt||po.parcels.length||po.rows.some(row=>row.accepted)?purchaseState(po):'待确认'}</Chip></td>
      <td><CellDate value={po.due}/></td><td>{po.parcels.length} 个包裹</td><td>{po.owner}</td><td><Button className="small" onClick={()=>open({kind:'purchase',id:po.id})}>查看采购单</Button></td>
    </tr>)}</Table>
  </Panel>;
}
export function SupplierList({state,go}) {
  return <Panel><Table columns={['供应商','可生产制品','参考交期','对接人','采购记录']}>{suppliers.map(s=><tr key={s.name}><td><strong>{s.name}</strong></td><td><div className="actions">{s.categories.map(c=><Tag key={c}>{c}</Tag>)}</div></td><td>{s.days} 天</td><td>{s.owner}</td><td><Button className="small" icon="arrow" onClick={()=>go('proc-records',s.name)}>{state.purchases.filter(p=>p.supplier===s.name).length} 笔采购</Button></td></tr>)}</Table></Panel>;
}
