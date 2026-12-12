import {mergeApprovedOrders} from './approved-procurement/state.js';
import {parcelInTransit} from './inbound-tracking.js';

export const suppliers = [
  { name: '青禾亚克力', categories: ['挂件', '立牌', '书签'], days: 3, owner: '林晓' },
  { name: '山岚制品', categories: ['挂件', '立牌', '行李牌', '相框'], days: 4, owner: '周宁' },
  { name: '方圆工艺', categories: ['磁贴', '徽章', '钥匙扣', '书签'], days: 3, owner: '陈一' },
];
export const locations = ['A-01', 'A-02', 'A-03', 'A-04', 'B-01', 'B-02', 'B-03', 'C-01'];
export const carriers = ['顺丰速运', '中通快递', '圆通速递', '京东物流', '申通快递', '其他'];
export const sources = ['画布', '做同款', 'Shop'];
export const qty = (list, key = 'qty') => list.reduce((sum, item) => sum + (item[key] || 0), 0);
export const getLines = state => state.orders.flatMap(order => order.items.map(item => ({ ...item, order })));
export const getParcels = state => state.purchases.flatMap(po => po.parcels.map(parcel => ({ ...parcel, po })));
export const parcelRelatesToLines = (parcel, ids) =>
  (parcel.rows.length ? parcel.rows : parcel.po.rows).some(row=>ids.includes(row.line));
export const getOutbound = state => state.outbound;
export const dateTime = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
const idOf = (state, prefix) => prefix + '-' + String(state.sequence++).padStart(4, '0');
const record = (state, action, target, detail) => state.events.unshift({ id: idOf(state, 'LOG'), at: dateTime(), action, target, detail });
const signedAt = '2026-12-09 15:22';
const fixtureTime = '2026-12-09 14:10';
export const splitShipmentSampleNumber = 'DEMO-SPLIT-01';
const makeOrder = (number, source, price, products, buyer) => {
  const id = 'DEMO-' + number;
  return { id, source, price, buyer: '示例客户 ' + buyer, recipient: '示例收件人', address: '上海市 · 示例地址 100 号', phone: '138****0000', region: 'CN', owner: '林晓', date: '2026-12-07 11:' + (buyer === 1 ? '00' : String(buyer).padStart(2, '0')), due: '2026-12-12 18:00', items: products.map(([name, category, qty, received = 0, extra = {}], index) => ({
    id: id + '-' + (index + 1), name, category, qty, received, rejected: 0, lot: received ? [{ qty: received, location: 'A-0' + ((index % 4) + 1), ref: '初始演示库存' }] : [],
    spec: (category === '立牌' ? '80 mm · 透明底座' : category === '挂件' ? '45 mm · 双面印刷' : '标准规格 · 单件包装'), source, version: 1, sends: [], ...extra,
  })) };
};

export function addSplitShipmentSample(state) {
  const supplier='青禾亚克力';
  if (state.orders.some(order=>order.id==='DEMO-10130')||
      state.purchases.some(purchase=>purchase.supplier===supplier&&purchase.external===splitShipmentSampleNumber)) return state;

  const order=makeOrder(10130,'画布',169,[['月牙亚克力挂件','挂件',3],['星星亚克力挂件','挂件',2]],12);
  state.orders.push(order);
  createPurchase(state,{
    supplier,external:splitShipmentSampleNumber,
    rows:order.items.map(item=>({line:item.id,qty:item.qty})),
  });
  return state;
}

export function addFulfillmentSamples(state) {
  if (!state.orders.some(order=>order.id==='DEMO-10131')) {
    state.orders.push(makeOrder(10131,'Shop',99,[['山海纪念挂件','挂件',2]],13));
  }
  return addSplitShipmentSample(state);
}

export function initialState() {
  const orders = [
    makeOrder(10129, '画布', 713.4, [['猫咪雨伞挂件','挂件',2],['海边场景立牌','立牌',1],['白云亚克力书签','书签',2,2],['月亮行李牌','行李牌',1,1],['松果磁贴','磁贴',3],['彩虹相框','相框',1,1],['郁金香徽章','徽章',4,4],['小狗钥匙扣','钥匙扣',2]], 11),
    makeOrder(10128, '做同款', 388.9, [['森林场景立牌','立牌',1,1],['星星姓名挂件','挂件',3,3],['鲸鱼冰箱贴','磁贴',2],['圆形纪念徽章','徽章',4],['露营行李牌','行李牌',1]], 10),
    makeOrder(10127, '画布', 194.6, [['小熊相框立牌','立牌',1,1],['云朵挂件','挂件',2],['柠檬徽章','徽章',2,0,{blocked:'缺少可生产的正面图稿'}],['星光书签','书签',1]], 9),
    makeOrder(10126, 'Shop', 129, [['海风亚克力立牌','立牌',2,2,{sku:'SHOP-AC-01'}]], 8),
    makeOrder(10125, '画布', 89, [['远山立牌','立牌',1,1]], 7),
    makeOrder(10124, '做同款', 112, [['夕阳相框','相框',1,1],['银杏书签','书签',2,2]], 6),
    makeOrder(10123, 'Shop', 69, [['海风亚克力立牌','立牌',1,1,{sku:'SHOP-AC-01'}]], 5),
    makeOrder(10122, '画布', 169, [['樱花挂件','挂件',5]], 4),
    makeOrder(10121, '做同款', 126, [['纸飞机挂件','挂件',2]], 3),
    makeOrder(10120, '画布', 229, [['摘星小屋立牌','立牌',2,0,{blocked:'生产文件包未就绪',version:null}]], 2),
    makeOrder(10119, '画布', 157.6, [['星轨猫咪挂件','挂件',3],['海盐贝壳挂件','挂件',1,0,{source:'做同款'}]], 1),
  ];
  orders.filter(o=>o.source==='Shop').forEach(o=>{o.items[0].lot[0].location='B-01';});
  const [o29,o28,o27,o26,o25,o24] = orders;
  const p = (n, supplier, entries, parcels = []) => ({
    id: crypto.randomUUID(), external: '3841209000'+n, supplier, owner: suppliers.find(s=>s.name===supplier).owner, at:fixtureTime,
    rows: entries.map(([item,count])=>({line:item.id,qty:count})), parcels,
  });
  const parcel = (n, entries, status, carrier='顺丰速运') => ({
    id:'IN-1209-0'+n, tracking:'SF126091280'+n, carrier, status, at:status==='待实收'?signedAt:fixtureTime,
    ...(status==='运输中'?{trackingStartedAt:Date.now()}:{}),
    rows:entries.map(([item,count])=>({line:item.id,qty:count})), notes:status==='待实收'?'快递已送达示例仓，等待仓管签收验货。':'包裹已揽收，正在运往示例仓。',
  });
  const a = [[o29.items[0],2],[o28.items[4],1]];
  const b = [[o29.items[1],1],[o27.items[1],2]];
  const c = [[o29.items[4],3],[o29.items[7],2],[o28.items[2],2],[o28.items[3],4]];
  const d = [[o27.items[3],1]];
  const purchases = [
    p(1,'山岚制品',a,[parcel(1,a,'待实收')]), p(2,'山岚制品',b,[parcel(2,b,'运输中')]),
    p(3,'方圆工艺',c,[parcel(3,c.slice(0,2),'待实收','中通快递'), parcel(4,c.slice(2),'运输中','中通快递')]),
    p(4,'青禾亚克力',d),
  ];
  const historical = [[o29.items[2],2],[o29.items[3],1],[o29.items[5],1],[o29.items[6],4],[o28.items[0],1],[o28.items[1],3],[o27.items[0],1],[o25.items[0],1],[o24.items[0],1],[o24.items[1],2]];
  historical.forEach(([item,count],index)=>{
    const supplier = suppliers.find(s=>s.categories.includes(item.category)).name;
    const rows = [{line:item.id,qty:count,good:count,bad:0,location:item.lot[0].location}];
    const po = p(index+10,supplier,[[item,count]],[{...parcel(index+10,[[item,count]],'已实收'),rows,checkedAt:fixtureTime}]);
    item.lot[0].ref=po.parcels[0].id;
    purchases.push(po);
  });
  return addFulfillmentSamples({
    sequence: 100, orders, purchases, supplierOrderNumbersOnly:true,
    stock: [{ sku:'SHOP-AC-01', name:'海风亚克力立牌', location:'B-01', available: 8 }],
    outbound: [
      { id:'OUT-1209-01', order:o25.id, status:'已打包', at:fixtureTime },
      { id:'OUT-1209-02', order:o24.id, status:'已发货', at:fixtureTime, shippedAt:fixtureTime, carrier:'顺丰速运', tracking:'SF8609201209' },
    ],
    issues: [{id:'EX-1209-01',type:'物流异常',order:o24.id, line:null, note:'用户反馈派送地址需核对。', scope:'售后', status:'待处理', owner:'陈一', at:fixtureTime}],
    ledger: [
      {id:'IV-1209-01',at:fixtureTime,type:'用户出库',target:'OUT-1209-02',product:'夕阳相框、银杏书签',location:'A-01 / A-02',qty:-3,order:o24.id},
      {id:'IV-1209-02',at:fixtureTime,type:'现货占用',target:o26.id,product:'海风亚克力立牌',location:'B-01',qty:2,order:o26.id},
      {id:'IV-1209-03',at:fixtureTime,type:'现货占用',target:'DEMO-10123',product:'海风亚克力立牌',location:'B-01',qty:1,order:'DEMO-10123'},
    ],
    events: [{id:'LOG-0001', at:fixtureTime,action:'初始化示例订单',target:'全部订单',detail:'示例订单来自画布、做同款和 Shop'}],
    adjustments: [],
  });
}
export function lineState(state, item) {
  if (item.received >= item.qty) return '已齐套';
  if (item.blocked) return '待复核';
  if (state.purchases.some(po => po.rows.some(row => row.line === item.id))) return '已采购';
  return '可采购';
}
export const openIssues = (state, orderId) => state.issues.filter(issue=>issue.order===orderId && issue.status!=='已关闭');
export function orderState(state, order) {
  const out = state.outbound.find(row=>row.order===order.id);
  if (out?.status === '已签收') return '已签收';
  if (out?.status === '已发货') return '已寄出';
  if (state.adjustments.some(change=>change.order===order.id&&change.status==='待审核')||
      openIssues(state,order.id).some(i=>i.scope==='收发货')) return '需处理';
  if (out?.status === '已打包') return '待发货';
  if (order.items.every(item=>item.received===item.qty)) return '待打包';
  if (order.items.every(item=>['可采购','待复核'].includes(lineState(state,item)))) return '待接单';
  return '制作中';
}
export function nextStep(state, order) {
  const status = orderState(state,order);
  if (status==='需处理'&&state.adjustments.some(change=>change.order===order.id&&change.status==='待审核')) return ['审核改址','order-changes'];
  if (status==='待接单'&&order.items.every(item=>item.blocked)) return ['复核资料','proc-pool'];
  if (status !== '制作中') return ({待接单:['采购并接单','proc-pool'],需处理:['处理异常','in-issues'],待打包:['打包','outbound'],待发货:['发货','outbound'],已寄出:['查看物流','outbound'],已签收:['查看物流','outbound']})[status];
  const ids=order.items.map(item=>item.id);
  const parcels=getParcels(state).filter(p=>parcelRelatesToLines(p,ids));
  if (parcels.some(p=>p.status==='待实收')) return ['质检入库','inbound'];
  if (order.items.some(item=>['可采购','待复核'].includes(lineState(state,item)))) return ['跟进采购','proc-pool'];
  if (parcels.length) return ['跟进来货','inbound'];
  return ['登记运单','inbound'];
}
export const unconfirmedParcelRows = po => {
  const recorded=po.parcels.flatMap(parcel=>parcel.rows);
  return po.rows.map(row=>({...row,qty:row.qty-qty(recorded.filter(entry=>entry.line===row.line))}))
    .filter(row=>row.qty>0);
};
export function purchaseState(po) {
  if (!po.parcels.length) return '待登记运单';
  if (po.parcels.some(p=>p.status==='待实收')) return '待实收';
  if (po.parcels.some(p=>p.status==='运输中')) return '运输中';
  if (po.parcels.some(p=>p.status==='待物流更新')) return '待物流更新';
  if (po.parcels.some(p=>p.rows.some(r=>r.good<r.qty))) return '实收有差异';
  return unconfirmedParcelRows(po).length?'部分实收':'已实收';
}
const ensure = (value, message) => { if (!value) throw new Error(message); };
const whole = n => Number.isInteger(n) && n >= 0;
const lineBy = (state, id) => state.orders.flatMap(o=>o.items).find(i=>i.id===id);
const orderByLine = (state, id) => state.orders.find(o=>o.items.some(i=>i.id===id));
const orderBy = (state, id) => state.orders.find(o=>o.id===id);
const getPo = (state, id) => state.purchases.find(po=>po.id===id);
const getParcel = (state, id) => getParcels(state).find(p=>p.id===id);
const getIssue = (state, id) => state.issues.find(i=>i.id===id);
const addLedger = (s, payload) => s.ledger.unshift({id:idOf(s,'IV'),at:dateTime(),...payload});
const addIssue = (s,payload) => s.issues.unshift({id:idOf(s,'EX'),status:'待处理',at:dateTime(),...payload});
function createPurchase(s, { supplier, external, rows, cost='', owner='林晓', issue }) {
  const vendor = suppliers.find(v=>v.name===supplier);
  ensure(vendor && external, '请填写供应商和供应商订单号。');
  ensure(!s.purchases.some(p=>p.supplier===supplier&&p.external===external), '该供应商订单号已登记。');
  ensure(rows.length && rows.every(row=>whole(row.qty)&&row.qty>0&&vendor.categories.includes(lineBy(s,row.line)?.category)), '请核对供应商可生产的类别和采购件数。');
  ensure(cost===''||(Number.isFinite(Number(cost))&&Number(cost)>=0),'请填写有效的采购总价。');
  const id=crypto.randomUUID();
  s.purchases.unshift({id,supplier,external,rows,parcels:[],owner,at:dateTime(),issue,cost:cost===''?null:Number(cost)});
  record(s,issue?'登记补单':'登记采购',external,supplier);
  return id;
}
export function apply(state, type, data) {
  const s = structuredClone(state);
  switch (type) {
    case 'approved-procurement-orders':
      return mergeApprovedOrders(s,data.orders,{
        now:dateTime(),trackingStartedAt:Date.now(),nextId:idOf,addLedger,addIssue,record,locations,resetIds:data.resetIds,
      });
    case 'approved-procurement-drafts':
    case 'approved-procurement-returned': {
      const field=type==='approved-procurement-drafts'?'drafts':'returned';
      s.approvedProcurement={...s.approvedProcurement,[field]:data.value};
      break;
    }
    case 'download':
    case 'send': {
      const items=data.ids.map(id=>lineBy(s,id));
      ensure(items.length && items.every(i=>i?.version&&!i.blocked&&(type==='download'||lineState(s,i)==='可采购')), '所选明细中有生产资料未就绪或已经采购的商品。');
      if (type==='send') {
        const vendor=suppliers.find(v=>v.name===data.supplier);
        ensure(vendor&&items.every(i=>vendor.categories.includes(i.category)), '请选择能生产所选商品的供应商。');
        items.forEach(i=>{i.sends.push({version:i.version,at:dateTime(),supplier:data.supplier});});
      } else items.forEach(i=>{i.downloaded=i.version;});
      record(s,type==='send'?'记录发包':'下载生产资料',data.ids.join('、'),data.supplier||'演示 ZIP');
      break;
    }
    case 'review': {
      const item=lineBy(s,data.id);
      ensure(item?.blocked && data.note, '请填写复核记录。');
      item.version=(item.version||0)+1;
      delete item.blocked;
      record(s,'复核放行',item.id,data.note);
      break;
    }
    case 'block': {
      const item=lineBy(s,data.id);
      ensure(item&&lineState(s,item)==='可采购'&&data.note, '仅可对待采购商品登记补件，请填写原因。');
      item.blocked=data.note;
      record(s,'登记补件',item.id,data.note);
      break;
    }
    case 'purchase': {
      const items=[...new Set(data.ids)].map(id=>lineBy(s,id));
      ensure(items.length&&items.every(i=>i?.version&&lineState(s,i)==='可采购'), '所选明细已有采购记录或资料未就绪。');
      ensure(new Set(items.map(i=>i.category)).size===1, '同一批次请选择同一制品类别。');
      createPurchase(s,{...data,rows:items.map(i=>({line:i.id,qty:i.qty-i.received}))});
      break;
    }
    case 'waybill': {
      const po=getPo(s,data.id);
      const waybills=(data.waybills??[data]).map(({carrier,tracking})=>({carrier,tracking:tracking?.trim()}));
      ensure(po&&waybills.length&&waybills.every(({carrier,tracking})=>carriers.includes(carrier)&&tracking), '请选择快递公司并填写运单号。');
      const key=({carrier,tracking})=>JSON.stringify([carrier,tracking.trim().toUpperCase()]);
      const registered=new Set(getParcels(s).map(key));
      const trackingStartedAt=Date.now();
      for (const waybill of waybills) {
        const reference=key(waybill);
        ensure(!registered.has(reference),'运单号 '+waybill.tracking+' 已登记或重复填写。');
        registered.add(reference);
        const id=idOf(s,'IN');
        po.parcels.push({id,...waybill,status:'待物流更新',at:dateTime(),trackingStartedAt,rows:[]});
        record(s,'登记来货运单',id,po.external+' · '+waybill.tracking);
      }
      break;
    }
    case 'sign': {
      const found=getParcel(s,data.id), parcel=found?.po.parcels.find(p=>p.id===data.id);
      ensure(parcel&&parcelInTransit(parcel),'包裹已到仓或已实收。');
      parcel.status='待实收'; parcel.at=dateTime(); parcel.notes='已人工登记到仓，等待仓管清点质检。';
      record(s,'登记到仓',parcel.id,parcel.tracking);
      break;
    }
    case 'receive': {
      const found=getParcel(s,data.id), parcel=found?.po.parcels.find(p=>p.id===data.id);
      ensure(parcel?.status==='待实收','包裹已处理或尚未到仓。');
      const receiptByLine=new Map(data.rows.map(row=>[row.line,row]));
      ensure(receiptByLine.size===data.rows.length&&data.rows.every(row=>whole(row.good)&&whole(row.bad)), '请核对商品及实收件数。');
      if (!parcel.rows.length) {
        const eligible=new Map(unconfirmedParcelRows(found.po).map(row=>[row.line,row.qty]));
        ensure(data.rows.length&&data.rows.every(row=>row.good+row.bad>0&&row.good+row.bad<=(eligible.get(row.line)??0)),
          '请填写本包实际收到的商品件数，合计不能超过该采购单各商品可录入数量。');
        parcel.rows=data.rows.map(row=>({line:row.line,qty:row.good+row.bad}));
      }
      const pendingRows=parcel.rows.filter(row=>row.good===undefined);
      ensure(pendingRows.length&&pendingRows.length===data.rows.length,'请核对包裹内的待实收商品。');
      parcel.rows=parcel.rows.map(expected=>{
        if (expected.good!==undefined) return expected;
        const row=receiptByLine.get(expected.line), item=lineBy(s,expected.line), order=orderByLine(s,expected.line);
        ensure(row&&row.good+row.bad<=expected.qty,'合格与不良件数合计不能超过本包可录入数量。');
        ensure(item.received+row.good<=item.qty,'累计合格件数不能超过客户订单需求。');
        ensure(!row.good||locations.includes(row.location),'请为合格商品选择库位。');
        const short=expected.qty-row.good-row.bad;
        if (row.good) {
          item.received+=row.good;
          item.lot.push({ qty:row.good, location:row.location, ref:parcel.id });
          addLedger(s,{type:'质检入库',target:parcel.id,product:item.name,location:row.location,qty:row.good,order:order.id});
        }
        if (row.bad) {
          item.rejected+=row.bad;
          addLedger(s,{type:'不良隔离',target:parcel.id,product:item.name,location:'隔离区 Q-01',qty:row.bad,order:order.id});
        }
        if (short||row.bad){
          ensure(row.note,'存在短少或不良时请填写异常说明。');
          addIssue(s,{type:short&&row.bad?'短少与质检不良':short?'到货短少':'质检不良',line:item.id,order:order.id,scope:'收发货',owner:'林晓',related:parcel.id,missing:short+row.bad,bad:row.bad,note:row.note});
        }
        return {...expected,...row};
      });
      parcel.status='已实收'; parcel.checkedAt=dateTime(); parcel.owner='仓管 周宁';
      const affected=new Set(parcel.rows.map(row=>row.line));
      for (const issue of s.issues.filter(i=>affected.has(i.line)&&i.status==='补单中')) {
        if (lineBy(s,issue.line)?.received===lineBy(s,issue.line)?.qty) issue.status='已关闭';
      }
      record(s,'仓库实收与质检入库',parcel.id,qty(parcel.rows,'good')+' 件合格 · '+qty(parcel.rows,'bad')+' 件隔离');
      break;
    }
    case 'replace': {
      const issue=getIssue(s,data.id);
      ensure(issue?.status==='待处理'&&issue.missing>0,'该异常已进入处理。');
      issue.replacement=createPurchase(s,{...data, rows:[{line:issue.line,qty:issue.missing}],issue:issue.id});
      issue.status='补单中';
      break;
    }
    case 'pack': {
      const order=orderBy(s,data.id);
      ensure(order&&orderState(s,order)==='待打包','请先完成整单齐套和异常处理。');
      ensure(data.checked,'请确认已按库位拣货并核对所有商品。');
      s.outbound.unshift({id:idOf(s,'OUT'),order:order.id,status:'已打包',at:dateTime()});
      record(s,'完成整单打包',order.id,qty(order.items)+' 件');
      break;
    }
    case 'ship': {
      const out=s.outbound.find(o=>o.id===data.id), order=out&&orderBy(s,out.order);
      ensure(out?.status==='已打包'&&orderState(s,order)==='待发货','订单未打包或仍有阻塞。');
      ensure(data.carrier&&data.tracking,'请登记承运商和用户运单号。');
      ensure(!s.outbound.some(o=>o.carrier===data.carrier&&o.tracking===data.tracking),'该用户运单号已登记。');
      Object.assign(out,{status:'已发货',carrier:data.carrier,tracking:data.tracking,shippedAt:dateTime()});
      order.items.forEach(item=>item.lot.forEach(lot=>addLedger(s,{type:'用户出库',target:out.id,product:item.name,location:lot.location,qty:-lot.qty,order:order.id})));
      record(s,'确认出库发货',out.id,data.tracking);
      break;
    }
    case 'deliver': {
      const out=s.outbound.find(o=>o.id===data.id);
      ensure(out?.status==='已发货','仅已发货包裹可登记用户签收。');
      out.status='已签收';out.deliveredAt=dateTime();
      record(s,'用户签收',out.id,out.tracking);
      break;
    }
    case 'move': {
      const item=lineBy(s,data.id), order=orderByLine(s,data.id), lot=item?.lot[data.index];
      ensure(order&&lot&&!s.outbound.some(o=>o.order===order.id)&&locations.includes(data.location)&&lot.location!==data.location,'请选择新的库位，已打包或出库货位已锁定。');
      const from=lot.location;
      lot.location=data.location;
      addLedger(s,{type:'库位移转',target:lot.ref,product:item.name,location:from+' → '+lot.location,qty:lot.qty,order:order.id});
      record(s,'调整库位',item.id,data.note||from+' → '+lot.location);
      break;
    }
    case 'count': {
      const stock=s.stock.find(i=>i.sku===data.id);
      ensure(stock&&whole(data.available)&&data.note,'请输入可用现货盘点数量及差异原因。');
      const delta=data.available-stock.available;
      ensure(delta!==0,'实盘与账面数量一致。');
      stock.available=data.available;
      addLedger(s,{type:'现货盘点调整',target:stock.sku,product:stock.name,location:stock.location,qty:delta,order:'—'});
      record(s,'现货盘点调整',stock.sku,data.note);
      break;
    }
    case 'address-request': {
      const order=orderBy(s,data.id);
      ensure(order&&data.address&&data.address!==order.address&&data.note,'请填写新的收货地址及改址原因。');
      ensure(!s.outbound.some(o=>o.order===order.id),'订单已打包或发出，请通过售后跟进。');
      ensure(!s.adjustments.some(c=>c.order===order.id&&c.status==='待审核'),'该订单已有待审核的改址申请。');
      const change={id:idOf(s,'CHG'),order:order.id,from:order.address,to:data.address,note:data.note,status:'待审核',at:dateTime()};
      s.adjustments.unshift(change);
      record(s,'登记改址申请',order.id,change.id+' · '+data.note);
      break;
    }
    case 'address-review': {
      const change=s.adjustments.find(c=>c.id===data.id), order=change&&orderBy(s,change.order);
      ensure(change?.status==='待审核'&&!s.outbound.some(o=>o.order===order.id),'改址申请已处理，或订单作业已推进。');
      ensure(['通过','驳回'].includes(data.decision)&&data.note,'请选择审核结论并填写理由。');
      change.status=data.decision==='通过'?'已通过':'已驳回';change.result=data.note;change.reviewedAt=dateTime();
      if(data.decision==='通过')order.address=change.to;
      record(s,'审核改址申请',order.id,change.status+' · '+data.note);
      break;
    }
    case 'after': {
      const order=orderBy(s,data.id);
      ensure(order&&data.kind&&data.note,'请选择售后类型并填写原因。');
      addIssue(s,{type:data.kind,order:order.id,line:null,scope:'售后',note:data.note,owner:'陈一'});
      record(s,'登记售后',order.id,data.kind);
      break;
    }
    case 'close-after': {
      const issue=getIssue(s,data.id);
      ensure(issue?.scope==='售后'&&issue.status==='待处理'&&data.note,'请填写处理结果。');
      issue.status='已关闭';issue.resolution=data.note;
      record(s,'关闭售后',issue.id,data.note);
      break;
    }
    default: throw Error('无法识别此操作。');
  }
  return s;
}
export function stockRows(s) {
  const shipped = new Set(s.outbound.filter(o=>['已发货','已签收'].includes(o.status)).map(o=>o.order));
  const incomingParcels=getParcels(s).filter(p=>p.status!=='已实收');
  const unconfirmed=s.purchases.flatMap(unconfirmedParcelRows);
  const rows=getLines(s).filter(i=>!i.sku&&(!shipped.has(i.order.id)||i.rejected)).map(item=>{
    const trackingPending=qty(incomingParcels.filter(p=>p.status==='待物流更新').flatMap(p=>p.rows).filter(r=>r.line===item.id));
    const inTransit=qty(incomingParcels.filter(p=>p.status==='运输中').flatMap(p=>p.rows).filter(r=>r.line===item.id));
    const arriving=qty(incomingParcels.filter(p=>p.status==='待实收').flatMap(p=>p.rows).filter(r=>r.line===item.id));
    const unknownContents=qty(unconfirmed.filter(r=>r.line===item.id));
    const occupied=shipped.has(item.order.id)?0:item.received;
    return {id:item.id,name:item.name,item,order:item.order.id,sku:'订单专用',category:item.category,
      onHand:occupied,occupied,available:0,rejected:item.rejected,inTransit,arriving,unknownContents,trackingPending,
      incoming:trackingPending+inTransit+arriving+unknownContents,
      location:[...new Set([...(shipped.has(item.order.id)?[]:item.lot.map(l=>l.location)),...(item.rejected?['Q-01']:[])])].join(' / ')||'—',
    };
  }).filter(r=>r.onHand||r.incoming||r.rejected);
  return [...s.stock.map(stock=>{
    const reserved=getLines(s).filter(i=>i.sku===stock.sku&&!shipped.has(i.order.id));
    const occupied=qty(reserved,'received');
    return {...stock,id:stock.sku,order:'—',onHand:stock.available+occupied,occupied,incoming:0,rejected:0,category:'立牌',reserved,
      location:[...new Set([stock.location,...reserved.flatMap(i=>i.lot.map(l=>l.location))])].join(' / ')};
  }),...rows];
}
