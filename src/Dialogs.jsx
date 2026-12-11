import React, { useState } from 'react';
import { strToU8, zipSync } from 'fflate';
import {carriers,getLines,getParcels,lineState,locations,orderState,purchaseState,qty,splitShipmentSampleNumber,suppliers,unconfirmedParcelRows} from './domain.js';
import {procProgress} from './Procurement.jsx';
import {OrderDetail} from './Orders.jsx';
import {InboundParcels} from './Shipping.jsx';
import {Button,Chip,Details,Field,Icon,Info,LinkButton,Modal,Muted,Panel,PanelTitle,Select,Table,Tag} from './ui.jsx';

const titles={
  order:'订单详情',product:'商品采购详情',download:'下载生产资料',send:'标记已发包',review:'复核生产资料',block:'登记供应商补件',
  'purchase-new':'登记采购',purchase:'供应商采购单','confirm-po':'确认供应商交期',waybill:'手工登记来货运单',parcel:'来货包裹',
  receive:'实收、质检与入库',pack:'整单拣货与打包',ship:'登记用户运单',outbound:'用户发货单',
  issue:'异常处理',replace:'登记补单','inventory-line':'订单库存详情',move:'移库',count:'现货盘点调整',
  'address-request':'申请改址','address-review':'审核改址','after-new':'登记售后','close-after':'登记售后处理结果',guide:'履约样单',reset:'重置示例数据',
};
const drawers=new Set(['order','product','purchase','parcel','receive','pack','outbound','issue','inventory-line']);
const read = e=>Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([key,value])=>[key,typeof value==='string'?value.trim():value]));
const csv=value=>'"'+String(value).replaceAll('"','""')+'"';
function downloadZip(items) {
  const files={}, manifest=[['客户订单号','商品明细','商品','规格','件数','资料版本','文件']];
  for(const i of items) {
    const file=i.id+'-V'+i.version+'.txt';
    manifest.push([i.order.id,i.id,i.name,i.spec,i.qty,'V'+i.version,file]);
    files[file]=strToU8(['UseIt 生产资料示例','该文件用于演练采购。','订单 '+i.order.id,'商品 '+i.name,'规格 '+i.spec,'件数 '+i.qty,'版本 V'+i.version].join('\n'));
  }
  files['manifest.csv']=strToU8('\ufeff'+manifest.map(row=>row.map(csv).join(',')).join('\r\n'));
  const url=URL.createObjectURL(new Blob([zipSync(files)],{type:'application/zip'}));
  const anchor=document.createElement('a');
  anchor.href=url;anchor.download='UseIt-示例生产资料.zip';anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function Body({children}) { return <div className="dialog-body">{children}</div>; }
function Footer({children}) { return <footer className="dialog-foot">{children}</footer>; }
function Form({onSave,close,children,label='确认保存',disabled=false}) {
  const [error,setError]=useState('');
  return <form className="dialog-form" onSubmit={e=>{e.preventDefault();setError('');try{onSave(read(e));}catch(err){setError(err.message);}}}>
    <Body>{children}{error&&<div className="form-error" role="alert"><Icon name="alert"/>{error}</div>}</Body>
    <Footer><div className="actions auto"><Button onClick={close}>返回</Button><Button primary type="submit" disabled={disabled}>{label}</Button></div></Footer>
  </form>;
}
function Manifest({items,open}) {
  return <Table columns={['制品','客户订单','件数','版本']} label="所选商品清单">
    {items.map(i=><tr key={i.id}><td><strong>{i.name}</strong><Muted>{i.category} · {i.spec}</Muted></td>
      <td>{open?<LinkButton onClick={()=>open({kind:'order',id:i.order.id,line:i.id})}>{i.order.id}</LinkButton>:i.order.id}</td>
      <td>{i.qty} 件</td><td>{i.version?'V'+i.version:'—'}</td></tr>)}
  </Table>;
}
function PurchaseFields({allowed=suppliers,defaultSupplier,external=true}) {
  return <div className="form-grid">
    <Field label="供应商"><Select name="supplier" required defaultValue={defaultSupplier||''} placeholder="选择供应商" options={allowed.map(v=>v.name)}/></Field>
    {external&&<>
      <Field label="供应商订单号"><input name="external" required placeholder="例如淘宝采购订单号"/></Field>
      <Field label="预计到货日期"><input name="due" type="date" required defaultValue="2026-12-11"/></Field>
      <Field label="采购总价（元）"><input name="cost" type="number" min="0" step="0.01" placeholder="选填"/></Field>
    </>}
  </div>;
}
function WaybillFields({prefix=''}) {
  return <div className="form-grid">
    <Field label="快递公司"><Select name={prefix+'carrier'} required placeholder="选择快递公司" options={carriers} defaultValue=""/></Field>
    <Field label="快递单号"><input name={prefix+'tracking'} required placeholder="输入或扫码录入运单号"/></Field>
  </div>;
}
function InboundWaybillForm({close,onSave}) {
  const [entries,setEntries]=useState([1]);
  return <Form close={close} label={entries.length>1?'保存全部运单':'保存运单'} onSave={data=>onSave(entries.map(id=>({
    carrier:data[id+'-carrier'],tracking:data[id+'-tracking'],
  })))}>
    <Info>一张运单对应一个包裹。可一次登记多张，也可在供应商采购单里继续追加。仓库拆包时清点商品和件数。</Info>
    {entries.map((id,index)=><div key={id} role="group" aria-label={'运单 '+(index+1)}>
      {entries.length>1&&<div className="section-line"><strong>运单 {index+1}</strong><Button quiet className="small" aria-label={'移除运单 '+(index+1)} onClick={()=>setEntries(prev=>prev.filter(entry=>entry!==id))}>移除</Button></div>}
      <WaybillFields prefix={id+'-'}/>
    </div>)}
    <div><Button icon="plus" onClick={()=>setEntries(prev=>[...prev,prev.at(-1)+1])}>添加运单</Button></div>
  </Form>;
}
function ItemLinks({rows,lines,open,extra,openProcurement,quantityLabel='件数'}) {
  return <Table columns={['商品','客户订单',quantityLabel,...(extra?['实收结果']:[]),...(openProcurement?['采购操作']:[])]} label="单据商品明细">{rows.map(row=>{
    const item=lines.get(row.line);
    return <tr key={row.line}><td><strong>{item.name}</strong><Muted>{item.spec}</Muted></td><td><LinkButton onClick={()=>open({kind:'order',id:item.order.id,line:row.line})}>{item.order.id}</LinkButton></td><td>{row.qty} 件</td>
      {extra&&<td>{row.good===undefined?'待实收':<>{row.good} 合格 / {row.bad} 不良{row.qty>row.good+row.bad&&<> / {row.qty-row.good-row.bad} 短少</>}<Muted>{row.location||row.note}</Muted></>}</td>}
      {openProcurement&&<td>{!item.sku&&<LinkButton onClick={()=>openProcurement(item.id)}>查看采购明细</LinkButton>}</td>}</tr>;
  })}</Table>;
}

export function Overlay({layer,state,open,go,close,onBack,commit,notify,reset}) {
  const {kind,id}=layer;
  const lineMap=new Map(getLines(state).map(i=>[i.id,i]));
  const line=lineMap.get(id);
  const order=state.orders.find(o=>o.id===id);
  const po=state.purchases.find(p=>p.id===id);
  const parcel=getParcels(state).find(p=>p.id===id);
  const out=state.outbound.find(o=>o.id===id);
  const issue=state.issues.find(i=>i.id===id);
  const change=state.adjustments.find(c=>c.id===id);
  const items=layer.ids?.map(k=>lineMap.get(k))||[];
  const goTo=(page,q)=>{close();go(page,q);};
  const finish=(type,data,message,follow)=>{commit(type,data);notify(message);if(follow)open(follow,{replace:true});else close();};
  const form=(label,onSave,children,disabled=false)=><Form close={onBack||close} label={label} onSave={onSave} disabled={disabled}>{children}</Form>;
  const direct=(type,data,message,follow)=>{try{finish(type,data,message,follow);}catch(err){notify(err.message);}};
  const fromList=(data,label,follow)=>finish(kind,data,label,follow);
  let content;
  let subtitle='';
  switch(kind) {
    case 'order':
      subtitle=id;
      content=<OrderDetail state={state} id={id} line={layer.line} open={open} go={goTo} close={close}/>;
      break;
    case 'product': {
      subtitle=line.name+' · '+line.order.id;
      const status=lineState(state,line);
      content=<><Body>
        <Panel className="detail-card"><PanelTitle aside={<Chip>{procProgress(state,line)}</Chip>}>商品与规格</PanelTitle><Details items={ [['商品',line.name],['规格',line.spec],['生产件数',line.qty+' 件'],['关联订单',<LinkButton onClick={()=>open({kind:'order',id:line.order.id,line:id})}>{line.order.id}</LinkButton>]] }/></Panel>
        <Panel className="detail-card"><PanelTitle>生产资料</PanelTitle><Details items={ [['文件版本',line.version?'V'+line.version:'待生成'],['下载记录',line.downloaded?'V'+line.downloaded+' 已下载':'—'],['资料异常',line.blocked||'—']] }/>
          <div className="detail-actions">
            <Button icon="download" disabled={!line.version||!!line.blocked} onClick={()=>open({kind:'download',ids:[id]})}>下载资料</Button>
            <Button disabled={status!=='可采购'} onClick={()=>open({kind:'send',ids:[id]})}>标记已发包</Button>
            {status==='可采购'&&<Button onClick={()=>open({kind:'block',id})}>登记补件</Button>}
            {line.blocked&&<Button primary onClick={()=>open({kind:'review',id})}>复核放行</Button>}
          </div>
        </Panel>
        <Panel className="detail-card"><PanelTitle>发包记录</PanelTitle>{line.sends.length?line.sends.map((s,index)=><div className="linked-line" key={index}><Tag>V{s.version}</Tag><strong>{s.supplier}</strong><Muted>{s.at}</Muted></div>):<p className="muted">暂无发包记录。</p>}</Panel>
        {state.purchases.filter(p=>p.rows.some(r=>r.line===id)).map(p=><Panel key={p.id} className="detail-card"><PanelTitle>供应商采购</PanelTitle><LinkButton onClick={()=>open({kind:'purchase',id:p.id})}>{p.supplier} · {p.external}</LinkButton></Panel>)}
      </Body><Footer><Button className="auto" primary disabled={status!=='可采购'} onClick={()=>open({kind:'purchase-new',ids:[id]})}>登记采购</Button></Footer></>;
      break;
    }
    case 'download':
      content=form('下载示例 ZIP',()=>{
        commit('download',{ids:layer.ids});
        downloadZip(items);notify('示例生产资料已下载');close();
      },<><Info icon="file">ZIP 含生产清单和各商品的版本化示例规格文件。</Info><Manifest items={items}/></>);
      break;
    case 'send': {
      const allowed=suppliers.filter(v=>items.every(i=>v.categories.includes(i.category)));
      content=form('保存发包记录',data=>fromList({...data,ids:layer.ids},'发包记录已保存'),<><Info icon="file">采购员发出资料后，登记实际供应商与当前资料版本。</Info><Manifest items={items}/><PurchaseFields allowed={allowed} external={false}/>{!allowed.length&&<Info tone="warning">所选商品没有共同供应商，请按制品分类后重试。</Info>}</>,!allowed.length);
      break;
    }
    case 'block':
    case 'review':
      subtitle=line.name+' · '+line.order.id;
      content=form(kind==='review'?'复核通过并生成新版':'登记补件',data=>fromList({...data,id},kind==='review'?'新版资料已就绪，商品已回到采购待办':'商品已进入待复核'),<>
        <Details items={ [['当前版本',line.version?'V'+line.version:'未生成'],['阻塞原因',line.blocked||'待登记']] }/>
        <Field label={kind==='review'?'复核记录':'供应商补件说明'}><textarea name="note" required rows="3" placeholder={kind==='review'?'记录已核对的文件、规格或补件内容':'例如补齐亚克力刀线和底座尺寸'}/></Field>
        {kind==='review'&&<Info>原型会生成 V{(line.version||0)+1} 示例资料，保留旧版本发包记录。</Info>}
      </>);
      break;
    case 'purchase-new': {
      const allowed=suppliers.filter(v=>items.every(i=>v.categories.includes(i.category)));
      const valid=new Set(items.map(i=>i.category)).size===1&&allowed.length>0;
      const suggested=items[0]?.sends.at(-1)?.supplier;
      content=form('确认登记采购',data=>finish('purchase',{...data,ids:layer.ids},'采购已登记，供应商来货台已更新'),
        <><Manifest items={items}/>{valid?<PurchaseFields allowed={allowed} defaultSupplier={allowed.some(v=>v.name===suggested)?suggested:undefined}/>:<Info tone="warning" icon="alert">每批对应一个制品类别和一家供应商，请缩小所选范围后重试。</Info>}<Info>登记后自动关联客户订单商品。供应商发货后，由采购员手工补录快递单号。</Info></>,!valid);
      break;
    }
    case 'purchase': {
      subtitle=po.external+' · '+po.supplier;
      content=<><Body>
        <Panel className="detail-card"><PanelTitle aside={<Chip>{purchaseState(po)}</Chip>}>采购记录</PanelTitle>
          <Details items={ [['供应商订单号',po.external],['供应商',po.supplier],['采购员',po.owner],
            ['预计到货',po.due],['采购总价',po.cost==null?'—':new Intl.NumberFormat('zh-CN',{style:'currency',currency:po.currency||'CNY'}).format(po.cost)],['供应商确认',po.confirmedAt||'待登记'],['采购数量',qty(po.rows)+' 件'],['已登记运单',po.parcels.length+' 张']] }/>
        </Panel>
        <Panel><PanelTitle>关联订单商品</PanelTitle><ItemLinks rows={po.rows} lines={lineMap} open={open} quantityLabel="采购件数" openProcurement={lineId=>go('proc-pool',lineId,'purchase-item')}/></Panel>
        <Panel className="detail-card"><PanelTitle>来货运单</PanelTitle>
          {po.parcels.length?<InboundParcels parcels={po.parcels} open={open}/>:<p className="muted">待采购员手工登记。</p>}
        </Panel>
      </Body><Footer>
        <Button onClick={()=>open({kind:'confirm-po',id})}>登记交期确认</Button>
        <Button primary onClick={()=>open({kind:'waybill',id})}>{po.parcels.length?'追加来货运单':'登记来货运单'}</Button>
      </Footer></>;
      break;
    }
    case 'confirm-po':
      subtitle=po.supplier+' · '+po.external;
      content=form('保存供应商确认',data=>finish(kind,{...data,id},'已更新供应商交期',{kind:'purchase',id}),<>
        <Field label="供应商承诺到货日期"><input name="due" type="date" required defaultValue={po.due}/></Field>
        <Field label="交期备注"><textarea name="note" rows="3" placeholder="例如加急、延期原因或沟通结果"/></Field></>);
      break;
    case 'waybill': {
      subtitle=po.supplier+' · '+po.external;
      content=<InboundWaybillForm close={onBack||close} onSave={waybills=>finish(kind,{id,waybills},'已登记 '+waybills.length+' 张来货运单',{kind:'purchase',id})}/>;
      break;
    }
    case 'parcel':
      subtitle=parcel.tracking+' · '+parcel.carrier;
      content=<><Body>
        <Panel className="detail-card"><PanelTitle aside={<Chip>{parcel.status}</Chip>}>包裹信息</PanelTitle>
          <Details items={ [['供应商订单号',<LinkButton onClick={()=>open({kind:'purchase',id:parcel.po.id})}>{parcel.po.external}</LinkButton>],['来货包裹',parcel.id],['快递公司',parcel.carrier],['运单号',parcel.tracking],['供应商',parcel.po.supplier],['最近更新',parcel.at],['仓库实收',parcel.checkedAt],['经办人',parcel.owner||parcel.po.owner]] }/>
        </Panel>
        <Panel className="detail-card"><PanelTitle>物流节点</PanelTitle><div className="timeline"><i/><div><strong>{parcel.status==='已实收'?'仓库实收':parcel.status==='待实收'?'已到仓 · 待实收':'运单已登记'}</strong><Muted>{parcel.checkedAt||parcel.at}</Muted><p>{parcel.status==='已实收'?'已记录实收、质检及对应库位。':parcel.notes}</p></div></div></Panel>
        {parcel.rows.length?<Panel><PanelTitle>包裹商品</PanelTitle><ItemLinks rows={parcel.rows} lines={lineMap} open={open} extra/></Panel>:
          <Panel className="detail-card"><PanelTitle>包裹商品</PanelTitle><p className="muted">仓库实收时确认本包商品及件数。</p></Panel>}
      </Body><Footer><Button onClick={()=>goTo('inbound',parcel.po.external)}>查看供应商来货</Button>
        {parcel.status==='运输中'&&<Button primary onClick={()=>direct('sign',{id},'已登记到仓，等待仓库实收',{kind:'parcel',id})}>确认包裹已到仓</Button>}
        {parcel.status==='待实收'&&<Button primary icon="scan" onClick={()=>open({kind:'receive',id})}>实收质检</Button>}
      </Footer></>;
      break;
    case 'receive': {
      subtitle=parcel.tracking+' · '+parcel.po.external;
      const hasManifest=parcel.rows.length>0;
      const pendingRows=hasManifest?parcel.rows.filter(row=>row.good===undefined):unconfirmedParcelRows(parcel.po);
      content=form('确认实收并入库',data=>{
        const rows=pendingRows.map(r=>({
          line:r.line,good:Number(data[r.line+'-good']),bad:Number(data[r.line+'-bad']),
          location:data[r.line+'-bin'],note:data[r.line+'-note'],
        }));
        finish(kind,{id,rows:hasManifest?rows:rows.filter(row=>row.good||row.bad)},'实收已登记，订单进度和库存已更新',{kind:'parcel',id});
      },<>
        <Info icon="scan">{hasManifest?'核对已记录的本包应到件数，短少或不良会生成来货异常。':'按本包清点结果填写合格和不良件数，未收到的商品填 0。剩余采购件数继续等待后续来货。'}合格件入对应库位并占用给原订单，不良件入 Q-01 隔离区。</Info>
        {!pendingRows.length&&<Info tone="warning">该采购单已无可录入件数，请联系采购员核对该包裹。</Info>}
        {pendingRows.map((r,index)=>{
          const item=lineMap.get(r.line);
          return <Panel className="detail-card" key={r.line}><PanelTitle aside={<Tag>{hasManifest?'应到':'可录入'} {r.qty} 件</Tag>}>{item.name} <span className="muted">{item.order.id}</span></PanelTitle>
            <div className="form-grid receipt-grid">
              <Field label="合格件数"><input type="number" name={r.line+'-good'} min="0" max={r.qty} defaultValue={hasManifest?r.qty:0} required/></Field>
              <Field label="不良件数"><input type="number" name={r.line+'-bad'} min="0" max={r.qty} defaultValue="0" required/></Field>
              <Field label="合格商品库位"><Select options={locations} name={r.line+'-bin'} defaultValue={locations[index%locations.length]}/></Field>
              <Field label="异常说明"><input name={r.line+'-note'} placeholder={hasManifest?'短少或不良时必填':'有不良件时必填'}/></Field>
            </div></Panel>;
        })}
      </>,!pendingRows.length);
      break;
    }
    case 'pack':
      subtitle=id+' · '+order.recipient;
      content=form('确认已打包',data=>{
        const updated=commit(kind,{id,checked:data.checked==='on'});
        const shipment=updated.outbound.find(entry=>entry.order===id);
        notify('整单已打包，可登记用户运单');
        open({kind:'outbound',id:shipment.id},{replace:true});
      },<>
        <Info icon="packed">全部 {qty(order.items)} 件已合格入库，按下列库位拣货。确认发货时写入出库流水。</Info>
        <Panel><Table columns={['商品','应拣件数','库位']} label="拣货清单">{order.items.map(i=><tr key={i.id}><td>{i.name}</td><td>{i.qty} 件</td><td>{i.lot.map(l=>l.location+' × '+l.qty).join('、')}</td></tr>)}</Table></Panel>
        <label className="check-line"><input type="checkbox" name="checked" required/> 已核对全部商品和数量，并按客户订单完成打包</label>
      </>);
      break;
    case 'ship':
      subtitle=out.order+' · '+out.id;
      content=form('确认发货并出库',data=>finish(kind,{...data,id},'已写入用户出库流水并更新订单状态',{kind:'outbound',id}),<>
        <WaybillFields/><Info icon="truck">保存后同步客户订单、发货单和库存流水。请在包裹交接承运商后确认。</Info>
      </>);
      break;
    case 'outbound': {
      const target=state.orders.find(o=>o.id===out.order);
      const ready=out.status==='已打包'&&orderState(state,target)==='待发货';
      subtitle=out.id+' · '+out.order;
      content=<><Body><Panel className="detail-card"><PanelTitle aside={<Chip>{out.status}</Chip>}>发货信息</PanelTitle><Details items={ [
        ['客户订单号',<LinkButton onClick={()=>open({kind:'order',id:out.order})}>{out.order}</LinkButton>],['用户运单',out.tracking],['快递公司',out.carrier],
        ['打包时间',out.at],['寄出时间',out.shippedAt],['用户签收',out.deliveredAt],['收件人',target.recipient],['收件地址',target.address],
      ] }/></Panel>
        <Panel><PanelTitle>本次发货商品</PanelTitle><Manifest items={target.items.map(i=>lineMap.get(i.id))}/></Panel></Body>
      <Footer>
        {out.status==='已打包'?<Button onClick={close}>关闭</Button>:<Button onClick={()=>open({kind:'after-new',id:out.order})} icon="return">登记售后</Button>}
        {ready&&<Button primary onClick={()=>open({kind:'ship',id})}>登记用户运单</Button>}
        {out.status==='已发货'&&<Button primary onClick={()=>direct('deliver',{id},'用户签收已登记',{kind:'outbound',id})}>登记用户签收</Button>}
      </Footer></>;
      break;
    }
    case 'issue': {
      const replacement=state.purchases.find(purchase=>purchase.id===issue.replacement);
      subtitle=issue.id+' · '+issue.type;
      content=<><Body><Panel className="detail-card"><PanelTitle aside={<Chip>{issue.status}</Chip>}>异常信息</PanelTitle>
        <Details items={ [['客户订单号',<LinkButton onClick={()=>open({kind:'order',id:issue.order,line:issue.line})}>{issue.order}</LinkButton>],['商品',lineMap.get(issue.line)?.name],
          ['异常说明',issue.note],['负责人',issue.owner],['待补件数',issue.missing],['处理结果',issue.resolution]] }/></Panel>
        {replacement&&<Panel className="detail-card"><PanelTitle>补单进度</PanelTitle><LinkButton onClick={()=>open({kind:'purchase',id:replacement.id})}>{replacement.external}</LinkButton><Muted>{replacement.supplier} · 补单合格入库并满足原订单需求后，来货异常自动关闭。</Muted></Panel>}
      </Body><Footer><Button onClick={close}>关闭</Button>
        {issue.scope==='收发货'&&issue.status==='待处理'&&<Button primary onClick={()=>open({kind:'replace',id})}>登记补单</Button>}
        {issue.scope==='售后'&&issue.status==='待处理'&&<Button primary onClick={()=>open({kind:'close-after',id})}>登记处理结果</Button>}
      </Footer></>;
      break;
    }
    case 'replace':
      subtitle=issue.id+' · 待补 '+issue.missing+' 件';
      content=form('确认登记补单',data=>finish(kind,{...data,id},'补单已登记，可在来货台跟进',{kind:'issue',id}),<>
        <Info>补单继续关联原客户订单商品，合格收货后更新整单齐套进度。</Info>
        <PurchaseFields allowed={suppliers.filter(v=>v.categories.includes(lineMap.get(issue.line).category))}/>
      </>);break;
    case 'inventory-line':
      subtitle=line.name+' · '+line.order.id;
      content=<><Body><Panel className="detail-card"><PanelTitle>商品库存</PanelTitle><Details items={ [
        ['客户订单号',<LinkButton onClick={()=>open({kind:'order',id:line.order.id,line:id})}>{line.order.id}</LinkButton>],['累计合格入库',line.received+' / '+line.qty+' 件'],['不良隔离',line.rejected+' 件'],['归属','订单专用']
      ] }/></Panel><Panel><PanelTitle>入库批次与库位</PanelTitle><Table columns={['库位','数量','来源','操作']}>{line.lot.map((l,index)=><tr key={index}><td>{l.location}</td><td>{l.qty} 件</td><td>{l.ref}</td><td><Button className="small" disabled={state.outbound.some(o=>o.order===line.order.id)} onClick={()=>open({kind:'move',id,index})}>移库</Button></td></tr>)}</Table></Panel></Body><Footer><Button className="auto" icon="arrow" onClick={()=>goTo('ledger',line.order.id)}>查看库存流水</Button></Footer></>;
      break;
    case 'move': {
      const lot=line.lot[layer.index];
      subtitle=line.name+' · '+lot.qty+' 件';
      content=form('确认移库',data=>finish(kind,{...data,id,index:layer.index},'库位已更新，移库流水已记账'),<>
        <Details items={ [['原库位',lot.location],['关联订单',line.order.id]] }/>
        <Field label="移入库位"><Select name="location" required placeholder="选择移入库位" defaultValue="" options={locations.filter(l=>l!==lot.location)}/></Field>
        <Field label="备注"><input name="note" placeholder="记录调整原因"/></Field>
      </>);break;
    }
    case 'count': {
      const stock=state.stock.find(s=>s.sku===id);
      subtitle=stock.name+' · '+stock.sku;
      content=form('保存盘点差异',data=>finish(kind,{id,available:Number(data.available),note:data.note},'可用现货已调整并记账'),<>
        <Details items={ [['当前可用',stock.available+' 件'],['库位',stock.location]] }/>
        <Field label="实盘可用件数"><input name="available" type="number" min="0" step="1" required defaultValue={stock.available}/></Field>
        <Field label="差异原因"><textarea name="note" required rows="3" placeholder="记录盘盈或盘亏原因"/></Field>
      </>);break;
    }
    case 'address-request':
      content=form('提交改址申请',data=>finish(kind,{...data,id:data.orderId},'改址待审核，已暂停打包'),<>
        <Field label="客户订单号"><Select name="orderId" required defaultValue={id||''} placeholder="选择待打包前的订单" options={state.orders.filter(o=>!state.outbound.some(out=>out.order===o.id)).map(o=>o.id)}/></Field>
        <Field label="新收货地址"><input name="address" required placeholder="录入客户确认的新地址"/></Field>
        <Field label="改址原因"><textarea name="note" required rows="3"/></Field>
      </>);break;
    case 'address-review':
      subtitle=change.order+' · '+change.id;
      content=form('提交审核结果',data=>finish(kind,{...data,id},'审核结果已保存，订单恢复履约判断'),<>
        <Details items={ [['原地址',change.from],['申请地址',change.to],['申请原因',change.note]] }/>
        <Field label="审核结论"><Select options={['通过','驳回']} name="decision" required defaultValue="" placeholder="选择审核结论"/></Field>
        <Field label="审核理由"><textarea name="note" required rows="3"/></Field>
      </>);break;
    case 'after-new':
      content=form('创建售后工单',data=>finish('after',{...data,id:data.orderId},'售后工单已登记'),<>
        <Field label="客户订单号"><Select name="orderId" placeholder="选择订单" defaultValue={id||''} required options={state.orders.map(o=>o.id)}/></Field>
        <Field label="售后类型"><Select name="kind" required defaultValue="" placeholder="选择类型" options={['取消申请','退款申请','退货申请','换货申请','漏发错发','补发申请','物流异常']}/></Field>
        <Field label="说明"><textarea name="note" required rows="3" placeholder="描述用户反馈及需要处理的内容"/></Field>
      </>);break;
    case 'close-after':
      subtitle=issue.id;
      content=form('保存结果并关闭',data=>finish(kind,{...data,id},'售后处理结果已保存'),<Field label="处理结果"><textarea name="note" required rows="3" placeholder="填写沟通结果或补充关联单据"/></Field>);break;
    case 'guide':
      content=<><Body><div className="guide-list">
        <button type="button" onClick={()=>goTo('proc-pool','DEMO-10119')}><Icon name="clipboard"/><span><strong>采购一笔新订单</strong><Muted>DEMO-10119 · 勾选挂件，下载资料，发包并登记采购</Muted></span><Icon name="arrow"/></button>
        <button type="button" onClick={()=>goTo('inbound',splitShipmentSampleNumber)}><Icon name="box"/><span><strong>拆包登记两张来货运单</strong><Muted>{splitShipmentSampleNumber} · 2 款共 5 件商品</Muted></span><Icon name="arrow"/></button>
        <button type="button" onClick={()=>goTo('inbound','38412090001')}><Icon name="truck"/><span><strong>实收一个供应商包裹</strong><Muted>供应商单号 38412090001 · 同一包裹关联两笔客户订单</Muted></span><Icon name="arrow"/></button>
        <button type="button" onClick={()=>goTo('outbound','DEMO-10126')}><Icon name="packed"/><span><strong>打包并发出一笔齐套订单</strong><Muted>DEMO-10126 · Shop 现货已占用，可直接核对库位并打包</Muted></span><Icon name="arrow"/></button>
      </div></Body><Footer><Button className="auto" onClick={()=>open({kind:'reset'})}>重置示例数据</Button></Footer></>;
      break;
    case 'reset':
      content=<><Body><p>恢复初始示例订单，并清除本次演练的采购、仓储与发货变更。</p></Body><Footer><div className="actions auto"><Button onClick={onBack||close}>返回</Button><Button primary onClick={reset}>确认重置</Button></div></Footer></>;
      break;
    default: return null;
  }
  return <Modal title={titles[kind]} subtitle={subtitle} drawer={drawers.has(kind)} wide={kind==='order'} onClose={close} onBack={onBack}>{content}</Modal>;
}
