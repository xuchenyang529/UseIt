import React from 'react';
import {lineState,suppliers} from './domain.js';
import {Button,Panel,Table,Tag} from './ui.jsx';

export const procProgress = (state,item) => item.blocked?'待复核':lineState(state,item)==='已采购'||lineState(state,item)==='已齐套'?lineState(state,item):item.sends.at(-1)?.version===item.version?'已发包':item.downloaded===item.version?'已下载 · 待发':'未发包';

export function SupplierList({state,go}) {
  return <Panel><Table columns={['供应商','可生产制品','参考交期','对接人','采购记录']}>{suppliers.map(s=><tr key={s.name}><td><strong>{s.name}</strong></td><td><div className="actions">{s.categories.map(c=><Tag key={c}>{c}</Tag>)}</div></td><td>{s.days} 天</td><td>{s.owner}</td><td><Button className="small" icon="arrow" onClick={()=>go('inbound','',s.name)}>{state.purchases.filter(p=>p.supplier===s.name).length} 笔采购</Button></td></tr>)}</Table></Panel>;
}
