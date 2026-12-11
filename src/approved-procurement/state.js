import {getProductSource} from '../procurement-products.js';

const getPurchases = item => item.purchases ?? (item.purchase ? [item.purchase] : []);
const purchaseKey = (supplier, reference) => JSON.stringify([supplier, reference]);
const carrierNames = new Map([['顺丰','顺丰速运'], ['中通','中通快递'], ['圆通','圆通速递']]);
const officialCarrier = new Map([...carrierNames].map(([short, full]) => [full, short]));
const fullCarrier = carrier => carrierNames.get(carrier) ?? carrier;
const parcelKey = (carrier, tracking) => JSON.stringify([fullCarrier(carrier), tracking.trim().toUpperCase()]);
const timestamp = value => value?.replace(/\//g,'-').replace(/(?<=-)\d(?=-|\s)/g, number=>'0'+number);
const count = rows => rows.reduce((total,row)=>total+row.qty,0);
const lotsByLine = orders => new Map(orders.flatMap(order => order.items.map(item => [item.id,item])));

export function parseProductTags(value) {
  return [...new Set(value.split(/[、，,\r\n]+/u).map(tag=>tag.trim()).filter(Boolean))];
}

export function projectApprovedOrders(state, seeds, resetSamples = false) {
  const seedIds = new Set(seeds.map(order=>order.id));
  const normalized = new Map((state.approvedProcurement?.orders ?? seeds).map(order=>[order.id,order]));
  const hostOrders = new Map(state.orders.map(order=>[order.id,order]));
  const byLine = new Map();
  const outbound = new Map(state.outbound.map(row=>[row.order,row]));
  for (const purchase of state.purchases) {
    for (const row of purchase.rows) {
      const base = byLine.get(row.line) ?? [];
      base.push({
        reference:purchase.external, supplier:purchase.supplier, qty:row.qty,
        version:row.version, at:purchase.at, totalMinor:row.totalMinor,
        currency:row.currency, accepted:row.accepted, hostPurchaseId:purchase.id,
        parcels:purchase.parcels.flatMap(parcel=>parcel.rows.filter(item=>item.line===row.line).map(item=>({
          carrier:officialCarrier.get(parcel.carrier) ?? parcel.carrier,
          tracking:parcel.tracking, sentQty:item.qty, hostParcelId:parcel.id,
          ...(item.good!==undefined ? {receipt:{
            receivedQty:item.good+(item.bad??0),qualifiedQty:item.good,location:item.location,
          }} : {}),
        }))),
      });
      byLine.set(row.line,base);
    }
  }
  return [...new Set([...seeds.map(order=>order.id),...state.orders.map(order=>order.id)])].flatMap(id=>{
    const seed=seeds.find(order=>order.id===id);
    if (seed && (resetSamples||!hostOrders.has(id))) {
      return [{...seed,items:seed.items.map(item=>({...item,source:getProductSource(item)??'画布'}))}];
    }
    const order=hostOrders.get(id);
    if (!order) return [];
    const source=normalized.get(id);
    const sourceItems=lotsByLine(source?[source]:[]);
    const items=order.items.filter(item=>!item.sku).map(item=>{
      const old=sourceItems.get(item.id);
      const purchases=(byLine.get(item.id)??[]).map(record=>{
        const original=getPurchases(old??{}).find(row=>row.reference===record.reference&&row.supplier===record.supplier);
        return {...original,...record,version:record.version??original?.version??item.version??1,accepted:original?.accepted??record.accepted};
      });
      const {purchase:_legacyPurchase,...metadata}=old??{};
      const shipments=item.sends.map(send=>({...send}));
      const downloads=item.approvedDownloads??(item.downloaded ? [{version:item.downloaded}] : []);
      return {
        ...metadata,id:item.id,name:item.name,category:item.category,spec:item.spec,qty:item.qty,source:getProductSource(item,order),
        supplier:shipments.at(-1)?.supplier??'', version:item.blocked&&!old&&!item.cancelling?null:item.version,
        shipments,downloads,purchases,tags:item.tags??[],cancelled:item.cancelled,cancelling:item.cancelling,
      };
    });
    if (!items.length) return [];
    return [{
      ...source,id:order.id,date:order.date.replaceAll('-','/'),
      region:source?.region??order.region,
      country:source?source.country:order.region,owner:order.owner,
      outbound:outbound.get(id)?.tracking||source?.outbound,
      location:source?.location,
      items,
    }];
  });
}

function addSeedOrder(entry) {
  return {
    id:entry.id,source:'画布',price:0,buyer:'采购演示客户',recipient:'示例收件人',
    address:entry.region,phone:'',region:entry.country||'CN',owner:entry.owner??'采购员',
    date:timestamp(entry.date),due:'2026-12-12 18:00',
    items:entry.items.map(item=>({
      id:item.id,name:item.name,category:item.category,spec:item.spec,qty:item.qty,source:item.source,
      received:entry.outbound?item.qty:0,rejected:0,lot:[],sends:[],version:item.version,
    })),
  };
}

export function mergeApprovedOrders(state, incoming, options) {
  const { now, nextId, addLedger, addIssue, record, resetIds=[], locations }=options;
  const reset=new Set(resetIds);
  const resetLineIds=new Set(state.orders.filter(order=>reset.has(order.id)).flatMap(order=>order.items.map(item=>item.id)));
  if (reset.size) {
    state.orders=state.orders.filter(order=>!reset.has(order.id));
    state.outbound=state.outbound.filter(out=>!reset.has(out.order));
    state.issues=state.issues.filter(issue=>!reset.has(issue.order));
    state.ledger=state.ledger.filter(row=>!reset.has(row.order));
    state.adjustments=state.adjustments.filter(row=>!reset.has(row.order));
  }

  const orders=new Map(state.orders.map(order=>[order.id,order]));
  const items=new Map();
  for (const entry of incoming) {
    let order=orders.get(entry.id);
    if (!order) {
      order=addSeedOrder(entry);
      state.orders.push(order);
      if (entry.outbound) state.outbound.push({
        id:nextId(state,'OUT'),order:order.id,status:'已发货',tracking:entry.outbound,at:order.date,shippedAt:order.date,
      });
    }
    for (const product of entry.items) {
      const item=order.items.find(item=>item.id===product.id);
      if (!item) continue;
      const previousTags=item.tags??[];
      const tags=product.tags??[];
      if (JSON.stringify(tags)!==JSON.stringify(previousTags)) {
        item.tags=tags;
        record(state,'更新商品标签',item.id,tags.join('、')||'已清空');
      }
      item.version=product.version;
      item.sends=product.shipments;
      item.approvedDownloads=product.downloads;
      item.downloaded=product.downloads?.at(-1)?.version;
      item.cancelled=product.cancelled;
      item.cancelling=product.cancelling;
      const last=product.shipments.at(-1);
      item.blocked=product.cancelled?'商品已取消':product.cancelling?'取消处理中':
        !entry.country?'收货地址缺失':!product.version?(item.blocked||'生产文件包未就绪'):
        last?.version===product.version&&!last.closedReason?last.feedback:undefined;
      items.set(item.id,{order,item,product});
    }
  }

  const unrelated = row=>!items.has(row.line)&&!resetLineIds.has(row.line);
  const retainUnrelatedParcels = parcels=>parcels.flatMap(parcel=>{
    if (!parcel.rows.length) return [parcel];
    const rows=parcel.rows.filter(unrelated);
    return rows.length?[{...parcel,rows}]:[];
  });
  const oldPurchases=new Map(state.purchases.map(po=>[purchaseKey(po.supplier,po.external),po]));
  const oldIds=new Map(state.purchases.map(po=>[po.id,po]));
  const desiredKeys=new Set([...items.values()].flatMap(({product})=>
    getPurchases(product).map(purchase=>purchaseKey(purchase.supplier,purchase.reference))));
  const desired=new Map();
  const claimedPurchaseIds=new Set();
  for (const {order,item,product} of items.values()) {
    for (const purchase of getPurchases(product)) {
      const key=purchaseKey(purchase.supplier,purchase.reference);
      let group=desired.get(key);
      if (!group) {
        const renamed=oldIds.get(purchase.hostPurchaseId);
        const canReuseRenamed=renamed&&!desiredKeys.has(purchaseKey(renamed.supplier,renamed.external));
        const candidate=oldPurchases.get(key)??(canReuseRenamed?renamed:undefined);
        const previous=candidate&&!claimedPurchaseIds.has(candidate.id)?candidate:undefined;
        if (previous) claimedPurchaseIds.add(previous.id);
        const header={
          id:previous?.id??crypto.randomUUID(), external:purchase.reference,supplier:purchase.supplier,
          owner:previous?.owner??order.owner??'采购员',at:previous?.at??timestamp(purchase.at)??now,
          due:previous?.due,confirmedAt:previous?.confirmedAt,issue:previous?.issue,cost:previous?.cost,currency:previous?.currency,
          rows:previous?.rows.filter(unrelated)??[],parcels:[],
        };
        group={header,previous,parcels:new Map()};
        desired.set(key,group);
        if (!previous||previous.external!==header.external) {
          record(state,previous?'更正供应商订单号':'登记采购',header.external,header.supplier);
        }
      }
      const {header,previous,parcels}=group;
      const previousRow=previous?.rows.find(row=>row.line===item.id);
      header.rows.push({
        ...previousRow,line:item.id,qty:purchase.qty,version:purchase.version,
        totalMinor:purchase.totalMinor,currency:purchase.currency,accepted:purchase.accepted,
      });
      for (const row of purchase.parcels??[]) {
        const key=parcelKey(row.carrier,row.tracking);
        let parcel=parcels.get(key);
        const before=previous?.parcels.find(parcel=>parcel.id===row.hostParcelId||parcelKey(parcel.carrier,parcel.tracking)===key);
        if (!parcel) {
          parcel={
            id:before?.id??nextId(state,'IN'),carrier:fullCarrier(row.carrier),tracking:row.tracking,
            at:before?.at??now,checkedAt:before?.checkedAt,owner:before?.owner,
            status:before?.status??'运输中',notes:before?.notes??'采购台已手工登记运单。',
            rows: before?.rows.filter(unrelated)??[],
          };
          parcels.set(key,parcel);
          if (!before) record(state,'登记来货运单',parcel.id,header.external+' · '+parcel.tracking);
        }
        const priorRow=before?.rows.find(row=>row.line===item.id);
        const detail={...(priorRow??{}),line:item.id,qty:row.sentQty};
        if (row.receipt) {
          const good=row.receipt.qualifiedQty;
          const bad=row.receipt.receivedQty-good;
          const short=row.sentQty-row.receipt.receivedQty;
          const location=row.receipt.location||priorRow?.location||locations[0];
          Object.assign(detail,{good,bad,location});
          if (priorRow?.good===undefined) {
            const note=short||bad?'采购台实收 · '+short+' 件短少 · '+bad+' 件不良':'';
            detail.note=note;
            if (good) {
              if (item.received+good>item.qty) throw Error('合格实收数超过订单商品数量。');
              item.received+=good;
              item.lot.push({qty:good,location,ref:parcel.id});
              addLedger(state,{type:'质检入库',target:parcel.id,product:item.name,location,qty:good,order:order.id});
            }
            if (bad) {
              item.rejected+=bad;
              addLedger(state,{type:'不良隔离',target:parcel.id,product:item.name,location:'隔离区 Q-01',qty:bad,order:order.id});
            }
            if (short||bad) addIssue(state,{
              type:short&&bad?'短少与质检不良':short?'到货短少':'质检不良',line:item.id,order:order.id,
              scope:'收发货',owner:order.owner,related:parcel.id,missing:short+bad,bad,note,
            });
            parcel.checkedAt=now;
            parcel.owner='仓管';
            record(state,'仓库实收与质检入库',parcel.id,item.name+' · '+good+' 件合格');
          }
        }
        parcel.rows.push(detail);
      }
    }
  }

  const unaffected=state.purchases.filter(po=>!claimedPurchaseIds.has(po.id))
    .map(po=>({...po,rows:po.rows.filter(unrelated),parcels:retainUnrelatedParcels(po.parcels)}))
    .filter(po=>po.rows.length);
  const rebuilt=[...desired.values()].map(({header,previous,parcels})=>{
    const combined=[...parcels.values(),...retainUnrelatedParcels(
      (previous?.parcels??[]).filter(p=>!parcels.has(parcelKey(p.carrier,p.tracking)))
    )];
    for (const parcel of combined) {
      if (!parcel.rows.length) continue;
      if (parcel.rows.every(row=>row.good!==undefined)) parcel.status='已实收';
      else if (parcel.rows.some(row=>row.good!==undefined)||parcel.status==='已实收') parcel.status='待实收';
    }
    const prices=header.rows.filter(row=>Number.isSafeInteger(row.totalMinor));
    const currencies=new Set(prices.map(row=>row.currency));
    if (prices.length===header.rows.length&&currencies.size===1) {
      header.cost=prices.reduce((total,row)=>total+row.totalMinor,0)/100;
      header.currency=prices[0].currency;
    } else if (prices.length) {
      header.cost=undefined;
      header.currency=undefined;
    }
    return {...header,parcels:combined};
  });
  const result=[...rebuilt,...unaffected];
  const resultById=new Map(result.map(po=>[po.id,po]));
  for (const previous of state.purchases.filter(po=>po.parcels.some(parcel=>!parcel.rows.length))) {
    const retained=resultById.get(previous.id);
    if (previous.rows.some(row=>!resetLineIds.has(row.line)&&!retained?.rows.some(entry=>entry.line===row.line))) {
      throw Error('该供应商订单已有来货运单，请先在收发货台核对包裹再变更采购明细。');
    }
  }
  const oldOrder=new Map(state.purchases.map((po,index)=>[po.id,index]));
  state.purchases=result.sort((a,b)=>(oldOrder.get(a.id)??-1)-(oldOrder.get(b.id)??-1));

  for (const issue of state.issues.filter(issue=>issue.status==='补单中')) {
    const item=items.get(issue.line)?.item;
    if (item&&item.received===item.qty) issue.status='已关闭';
  }
  state.approvedProcurement={...state.approvedProcurement,orders:incoming};
  return state;
}

