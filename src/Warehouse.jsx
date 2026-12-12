import React, { useState } from 'react';
import {getLines,locations,orderState,qty,stockRows} from './domain.js';
import {Button,CellDate,Chip,Field,Icon,LinkButton,Metrics,Muted,Panel,PanelTitle,ProductMark,Select,Table,Tabs,Tag,match} from './ui.jsx';

export function Inventory({state,open,routeQuery}) {
  const [query,setQuery]=useState(routeQuery),[tab,setTab]=useState('全部');
  const rows=stockRows(state), list=rows.filter(r=>match(query,r.id,r.name,r.sku,r.location,r.order))
    .filter(r=>tab==='全部'||(tab==='Shop 现货'?!r.item:tab==='不良隔离'?r.rejected:r.item));
  return <>
    <Metrics items={[
      {label:'合格现有',value:qty(rows,'onHand'),unit:'件',icon:'boxes'}, {label:'订单占用',value:qty(rows,'occupied'),unit:'件',icon:'orders',tone:'blue'},
      {label:'可用现货',value:qty(rows,'available'),unit:'件',icon:'warehouse',tone:'green'}, {label:'已知在途件数',value:qty(rows,'inTransit'),unit:'件',icon:'truck',tone:'amber'},
    ]}/>
    <Panel>
      <Tabs value={tab} onChange={setTab} items={['全部','订单专用','Shop 现货','不良隔离']}/>
      <div className="compact-filters"><Field label="商品 / 订单 / 库位"><input placeholder="搜索商品名称、客户订单号或库位" value={query} onChange={e=>setQuery(e.target.value)}/></Field></div>
      <Table width={820} columns={['商品 / 库存类型','关联订单','库位','现有','占用','可用','待到货','不良隔离','操作']} label="库存台账">
        {list.map(r=><tr key={r.id}><td><div className="product-cell"><ProductMark category={r.category}/><div><strong>{r.name}</strong><Muted>{r.sku}</Muted></div></div></td>
          <td>{r.item?<LinkButton onClick={()=>open({kind:'order',id:r.order,line:r.id})}>{r.order}</LinkButton>:<span className="muted">{r.reserved.length} 笔占用</span>}</td><td>{r.location}</td>
          <td>{r.onHand}</td><td>{r.occupied}</td><td><strong>{r.available}</strong></td><td>{r.incoming}{r.incoming>0&&<Muted>{r.unknownContents||0} 件待确认包裹归属{r.trackingPending>0&&' · '+r.trackingPending+' 待物流更新'} · {r.inTransit||0} 在途 · {r.arriving||0} 待实收</Muted>}</td><td>{r.rejected}</td>
          <td><Button className="small" onClick={()=>open(r.item?{kind:'inventory-line',id:r.id}:{kind:'count',id:r.id})}>{r.item?'查看库存':'盘点调整'}</Button></td>
        </tr>)}</Table>
    </Panel>
  </>;
}
export function Bins({state,open,routeQuery}) {
  const [query,setQuery]=useState(routeQuery),[bin,setBin]=useState(''),[tab,setTab]=useState('订单齐套');
  const active=state.orders.filter(o=>!['已寄出','已签收'].includes(orderState(state,o)));
  const lines=getLines(state).filter(i=>active.some(o=>o.id===i.order.id));
  const rejected=getLines(state).filter(i=>i.rejected);
  const lots=lines.flatMap(i=>i.lot.map((lot,index)=>({ ...lot,item:i,index })));
  const list=active.filter(o=>match(query,o.id,o.items.map(i=>i.name)));
  return <Panel><Tabs value={tab} onChange={setTab} items={['订单齐套','仓库库位']}/>
    {tab==='订单齐套'?<>
      <div className="compact-filters"><Field label="订单 / 商品"><input placeholder="输入客户订单号或商品名" value={query} onChange={e=>setQuery(e.target.value)}/></Field></div>
      <Table width={800} columns={['客户订单号','齐套进度','待到商品','已占库位','发货状态','操作']} label="订单齐套列表">
        {list.map(o=>{
          const missing=o.items.filter(i=>i.received<i.qty), status=orderState(state,o);
          return <tr key={o.id}><td><LinkButton onClick={()=>open({kind:'order',id:o.id})}>{o.id}</LinkButton><Muted>{o.buyer}</Muted></td><td><strong>{qty(o.items,'received')} / {qty(o.items)} 件</strong></td>
            <td>{missing.length?missing.map(i=>i.name+' × '+(i.qty-i.received)).join('；'):'—'}</td><td>{[...new Set(o.items.flatMap(i=>i.lot.map(l=>l.location)))].join(' / ')||'—'}</td>
            <td><Chip>{status==='待打包'?'已齐套':status==='待发货'?'已打包':status==='需处理'?'有异常':'待齐套'}</Chip></td>
            <td><Button className="small" disabled={status!=='待打包'} onClick={()=>open({kind:'pack',id:o.id})}>查看拣货</Button></td></tr>;
        })}
      </Table>
    </>:<>
      <div className="bin-map"><PanelTitle icon="warehouse">示例仓 · 库位</PanelTitle><div className="bin-grid">
        {[...locations,'Q-01'].map(location=>{
          const amount=location==='Q-01'?qty(rejected,'rejected'):qty(lots.filter(l=>l.location===location))+qty(state.stock.filter(s=>s.location===location),'available');
          return <button type="button" key={location} aria-pressed={bin===location} onClick={()=>setBin(bin===location?'':location)} className={'bin '+(bin===location?'selected':'')}>
            <Icon name={location==='Q-01'?'alert':'archive'}/><strong>{location}</strong><span>{amount} 件</span></button>;
        })}</div></div>
      <Table width={740} columns={['库位','商品','客户订单','在库数','来源','操作']} label="库位内容">
        {bin==='Q-01'?rejected.map(i=><tr key={i.id}><td>Q-01</td><td>{i.name}</td><td><LinkButton onClick={()=>open({kind:'order',id:i.order.id,line:i.id})}>{i.order.id}</LinkButton></td><td>{i.rejected}</td><td>质检不良</td><td><Button className="small" onClick={()=>open({kind:'inventory-line',id:i.id})}>查看库存</Button></td></tr>):[
          ...lots.filter(l=>!bin||l.location===bin).map(l=><tr key={l.item.id+'-'+l.index}><td><Tag>{l.location}</Tag></td><td>{l.item.name}</td>
            <td><LinkButton onClick={()=>open({kind:'order',id:l.item.order.id,line:l.item.id})}>{l.item.order.id}</LinkButton></td><td>{l.qty} 件</td><td>{l.ref}</td>
            <td><Button className="small" disabled={state.outbound.some(o=>o.order===l.item.order.id)} onClick={()=>open({kind:'move',id:l.item.id,index:l.index})}>移库</Button></td></tr>),
          ...state.stock.filter(s=>s.available&&(!bin||s.location===bin)).map(s=><tr key={s.sku}><td><Tag>{s.location}</Tag></td><td>{s.name}</td><td>—</td><td>{s.available} 件</td><td>Shop 可用现货</td><td><Button className="small" onClick={()=>open({kind:'count',id:s.sku})}>盘点</Button></td></tr>),
        ]}
      </Table>
    </>}</Panel>;
}
export function Ledger({state,open,routeQuery}) {
  const [query,setQuery]=useState(routeQuery),[kind,setKind]=useState('');
  return <Panel>
    <div className="compact-filters"><Field label="商品 / 业务单据"><input placeholder="输入客户订单、库位或单据号" value={query} onChange={e=>setQuery(e.target.value)}/></Field>
      <Field label="流水类型"><Select placeholder="全部类型" options={[...new Set(state.ledger.map(r=>r.type))]} value={kind} onChange={e=>setKind(e.target.value)}/></Field><Button className="auto" icon="clipboard" onClick={()=>open({kind:'count',id:state.stock[0].sku})}>盘点现货</Button>
    </div>
    <Table width={780} columns={['发生时间','流水类型','商品','库位','数量','业务单据','关联订单']} label="库存流水">
      {state.ledger.filter(r=>(!kind||r.type===kind)&&match(query,r.order,r.target,r.product,r.location)).map(r=><tr key={r.id}><td><CellDate value={r.at}/></td>
        <td><strong>{r.type}</strong></td><td>{r.product}</td><td>{r.location}</td><td><strong className={r.qty<0?'negative':''}>{r.type==='库位移转'?r.qty:r.qty>0?'+'+r.qty:r.qty}</strong></td>
        <td>{r.target}</td><td>{r.order==='—'?'—':<LinkButton onClick={()=>open({kind:'order',id:r.order})}>{r.order}</LinkButton>}</td>
      </tr>)}
    </Table>
  </Panel>;
}
