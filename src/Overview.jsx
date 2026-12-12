import React, {useState} from 'react';
import {getLines,getParcels,lineState,orderState,qty,sources,stockRows} from './domain.js';
import {Button,CellDate,Chip,Field,Icon,Info,LinkButton,Metrics,Muted,Panel,PanelTitle,Table,Tag,match} from './ui.jsx';

const sourceText={
  画布:['用户从画布提交原创设计，确认制品、规格与数量后下单。','生产资料 → 采购制作 → 质检入库 → 整单发货'],
  做同款:['用户基于现有设计生成自己的版本后下单。','保存设计版本与个性化规格，进入定制履约'],
  Shop:['用户在 Shop 直接购买设计品，可按供货方式配置现货或按单采购。','有现货的标准 SKU 按订单占用，定制商品走采购'],
};
export function Overview({state,go,sourceOnly}) {
  const lines=getLines(state), parcels=getParcels(state);
  const tasks=[
    ['准备生产','采购员','采购待办',lines.filter(i=>lineState(state,i)==='可采购').length,'proc-pool','clipboard'],
    ['仓库收货','仓管','待实收包裹',parcels.filter(p=>p.status==='待实收').length,'inbound','inbound'],
    ['拣货与打包','仓管','待打包订单',state.orders.filter(o=>orderState(state,o)==='待打包').length,'outbound','warehouse'],
    ['交接承运商','发货员','待发货订单',state.orders.filter(o=>orderState(state,o)==='待发货').length,'outbound','truck'],
  ];
  return <>
    {!sourceOnly&&<Panel className="overview-panel">
      <PanelTitle icon="activity">履约待办</PanelTitle>
      <div className="task-grid">{tasks.map(([label,role,task,count,page,icon])=><button key={label} type="button" onClick={()=>go(page)} className="task">
        <Icon name={icon} size={20}/><div><strong>{label}</strong><Muted>{role} · {task}</Muted></div><b>{count}</b><Icon name="arrow"/>
      </button>)}</div>
    </Panel>}
    <Panel className="overview-panel">
      <PanelTitle icon="orders" aside={<Button icon="arrow" className="small" onClick={()=>go('orders')}>全部订单</Button>}>订单来源</PanelTitle>
      <div className="source-grid">{sources.map((source,index)=>{
        const orders=state.orders.filter(o=>o.source===source);
        return <article key={source} className="source-card">
          <div className="source-top"><span className={'metric-icon '+['gray','blue','green'][index]}><Icon name={['file','boxes','orders'][index]} size={20}/></span><strong>{source}</strong><span className="auto">{orders.length} 单</span></div>
          <p>{sourceText[source][0]}</p><Muted>{sourceText[source][1]}</Muted>
          <LinkButton onClick={()=>go('orders','',source)}>查看订单 <Icon name="arrow" size={14}/></LinkButton>
        </article>;
      })}</div>
    </Panel>
    {!sourceOnly&&<Panel className="overview-panel"><PanelTitle icon="warehouse">仓储与异常</PanelTitle><Metrics items={[
      {label:'合格库存',value:qty(stockRows(state),'onHand'),unit:'件',icon:'warehouse',action:()=>go('stock')},
      {label:'到货异常',value:state.issues.filter(i=>i.scope==='收发货'&&i.status!=='已关闭').length,unit:'条',icon:'alert',tone:'amber',action:()=>go('in-issues')},
      {label:'生产资料待复核',value:lines.filter(i=>i.blocked).length,unit:'条',icon:'file',tone:'blue',action:()=>go('order-exceptions')},
      {label:'售后处理中',value:state.issues.filter(i=>i.scope==='售后'&&i.status!=='已关闭').length,unit:'条',icon:'return',tone:'green',action:()=>go('after')},
    ]}/></Panel>}
  </>;
}
export function System({state,go,rules}) {
  const [query,setQuery]=useState('');
  if (rules) return <div className="rule-stack">
    <Panel className="overview-panel"><PanelTitle icon="activity">单据关系</PanelTitle>
      <div className="rule-flow">{[['订单商品','orders'],['供应商采购单','inbound'],['来货包裹','inbound'],['库存批次','stock'],['用户发货单','outbound']].map(([name,page],i)=><React.Fragment key={name}>{i>0&&<Icon name="arrow"/>}<Button onClick={()=>go(page)}>{name}</Button></React.Fragment>)}</div>
      <p className="muted">一笔客户订单有多条商品。一笔采购单可合并多个客户订单的同类商品，可拆成多个包裹。入库批次记录商品、件数、运单和库位。</p>
    </Panel>
    <Panel className="overview-panel"><PanelTitle icon="clipboard">状态、写入与阻塞</PanelTitle><Table columns={['业务事件','更新状态','下游动作']}>{[
      ['采购员登记供应商订单','商品进入已采购，生成采购单','供应商发货后由采购员登记运单'],
      ['运单登记与追踪','系统按快递公司和运单号更新物流轨迹','物流签收后包裹进入待实收'],
      ['实收与质检','仓管按实际到货登记商品、件数和库位','合格件入库并占用，不良件隔离并生成异常'],
      ['地址变更待审核','订单暂缓打包，保留原地址','通过后更新收件地址，驳回后沿用原地址'],
      ['整单商品全部合格','客户订单可打包，保留订单库位','仓管按库位拣货，核对后完成打包'],
      ['登记用户运单并确认发货','写出库流水、扣减现有及占用库存','跟进用户签收与售后'],
      ['更正、退款或退货','售后记录负责人和处理结果','退款执行与退货回库审批纳入正式接入'],
    ].map(([event,state,next])=><tr key={event}><td><strong>{event}</strong></td><td>{state}</td><td>{next}</td></tr>)}</Table></Panel>
    <Panel className="overview-panel"><PanelTitle icon="warehouse">数量口径与异常归属</PanelTitle><Table columns={['场景','处理规则','工作入口']}>{[
      ['占用和可用','合格现有 = 订单占用 + 可用现货。定制件到仓后固定占用给原订单。Shop 标准 SKU 可共享，按单占用。','库存总览'],
      ['待到货','按采购数量跟进，仓库清点后确认运单内的商品与件数。','供应商来货'],
      ['分包与合单','同类商品可合并采购，同一采购单可分包来货。正常发货按客户订单整单打包。','采购明细、用户发货'],
      ['账实差异','标准 SKU 按实盘差异调整可用现货。订单专用件按批次和货位追溯，盘亏按异常审批。','库存流水与盘点'],
      ['错发、漏发、退换','经办人记录工单与处理结果。正式业务由财务确认退款、仓管验退与返库。','售后工单'],
    ].map(([scenario,rule,owner])=><tr key={scenario}><td><strong>{scenario}</strong></td><td>{rule}</td><td>{owner}</td></tr>)}</Table></Panel>
    <Panel className="overview-panel"><PanelTitle icon="history">一致性与操作日志</PanelTitle><p>列表和详情由同一份订单明细、采购包裹和库存流水生成。原型按供应商校验订单号，并校验运单号、重复实收和重复发货，失败时保留原数据。</p><Info>正式上线在服务端校验版本和幂等键，保留变更前后值、操作者、时间、原因及失败重试记录。</Info></Panel>
  </div>;
  return <Panel><div className="compact-filters"><Field label="动作 / 单据"><input placeholder="输入动作名称或关联单据" value={query} onChange={e=>setQuery(e.target.value)}/></Field></div>
    <Table columns={['时间','动作','关联单据','详细记录']} width={730}>{state.events.filter(event=>match(query,event.action,event.target,event.detail)).map(event=><tr key={event.id}><td><CellDate value={event.at}/></td><td><strong>{event.action}</strong></td><td>{event.target}</td><td>{event.detail}</td></tr>)}</Table></Panel>;
}
