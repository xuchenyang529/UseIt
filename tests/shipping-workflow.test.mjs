import assert from 'node:assert/strict';
import test from 'node:test';
import {inboundAction} from '../src/shipping-workflow.js';
import {apply,initialState,orderState,purchaseState,splitShipmentSampleNumber,stockRows} from '../src/domain.js';
import {projectApprovedOrders} from '../src/approved-procurement/state.js';
import {advanceInboundTracking,expectedInboundArrival} from '../src/inbound-tracking.js';

const shipment = (id, status) => ({id, tracking:id, status, rows:[{line:'ITEM-1',qty:1}]});
const purchase = (...parcels) => ({id:'PO-1', rows:[{line:'ITEM-1',qty:3}], parcels});

test('an exact waybill search opens that parcel while an order without waybills opens registration', () => {
  const po = purchase(shipment('IN-1','运输中'), shipment('IN-2','待实收'));
  assert.deepEqual(inboundAction(po,{query:' in-1 '}),{label:'查看物流',kind:'parcel',id:'IN-1'});
  assert.deepEqual(inboundAction(purchase()),{label:'登记来货运单',kind:'waybill',id:'PO-1'});
  assert.deepEqual(inboundAction(po),{label:'实收质检',kind:'receive',id:'IN-2'});
});

test('split waybills survive procurement sync and only warehouse receipts advance stock and readiness',()=>{
  let state=initialState();
  const getPurchase=()=>state.purchases.find(po=>po.external===splitShipmentSampleNumber);
  const getOrder=()=>state.orders.find(order=>order.id==='DEMO-10130');
  const [{line:moon},{line:star}]=getPurchase().rows;
  const waybills=[{carrier:'顺丰速运',tracking:'00001'},{carrier:'中通快递',tracking:'00002'}];
  const id=getPurchase().id;
  assert.throws(()=>apply(state,'waybill',{id,waybills:[waybills[0],waybills[0]]}),/重复填写/);
  assert.equal(getPurchase().parcels.length,0);
  state=apply(state,'waybill',{id,waybills});
  assert.throws(()=>apply(state,'waybill',{id,...waybills[0]}),/已登记/);
  state=apply(state,'approved-procurement-orders',{orders:projectApprovedOrders(state,[])});
  assert.deepEqual(getPurchase().parcels.map(parcel=>[parcel.tracking,parcel.rows]),[['00001',[]],['00002',[]]]);
  assert.equal(purchaseState(getPurchase()),'待物流更新');
  assert.equal(stockRows(state).find(row=>row.id===moon).unknownContents,3);
  assert.deepEqual(getOrder().items.map(item=>item.received),[0,0]);
  const [first,second]=getPurchase().parcels.map(parcel=>parcel.id);
  const startedAt=getPurchase().parcels[0].trackingStartedAt;
  const receipt=(line,good)=>({line,good,bad:0,location:'A-01'});
  assert.throws(()=>apply(state,'receive',{id:first,rows:[receipt(moon,2)]}),/尚未到仓/);
  state=advanceInboundTracking(state,startedAt+15_000);
  assert.equal(purchaseState(getPurchase()),'运输中');
  assert.deepEqual(getPurchase().parcels[0].trackingEvents.map(event=>event.label),['已揽收','运输中']);
  assert.ok(expectedInboundArrival(getPurchase()));
  state=advanceInboundTracking(state,startedAt+50_000);
  assert.equal(purchaseState(getPurchase()),'待实收');
  assert.ok(getPurchase().parcels.every(parcel=>parcel.trackingEvents.at(-1).label==='已签收'));
  assert.equal(expectedInboundArrival(getPurchase()),undefined);
  assert.deepEqual(getOrder().items.map(item=>item.received),[0,0]);
  assert.equal(advanceInboundTracking(state,startedAt+51_000),state);
  state=apply(state,'receive',{id:first,rows:[receipt(moon,2)]});
  assert.equal(state.issues.filter(issue=>issue.related===first).length,0);
  assert.equal(orderState(state,getOrder()),'制作中');
  assert.throws(()=>apply(state,'receive',{id:second,rows:[receipt(moon,2)]}),/不能超过/);
  state=apply(state,'receive',{id:second,rows:[receipt(moon,1),receipt(star,2)]});
  assert.equal(purchaseState(getPurchase()),'已实收');
  assert.equal(orderState(state,getOrder()),'待打包');
  assert.throws(()=>apply(state,'receive',{id:second,rows:[receipt(star,2)]}),/已处理/);
  assert.deepEqual(getOrder().items.map(item=>item.received),[3,2]);
});

test('a partially received purchase can append waybills after receiving the first parcel',()=>{
  let state=initialState();
  const getPurchase=()=>state.purchases.find(po=>po.external===splitShipmentSampleNumber);
  const {id,rows:[{line}]}=getPurchase();
  state=apply(state,'waybill',{id,carrier:'顺丰速运',tracking:'FIRST'});
  const first=getPurchase().parcels[0].id;
  state=apply(state,'sign',{id:first});
  state=apply(state,'receive',{id:first,rows:[{line,good:1,bad:0,location:'A-01'}]});
  assert.equal(purchaseState(getPurchase()),'部分实收');
  assert.equal(inboundAction(getPurchase()).label,'追加来货运单');
  state=apply(state,'waybill',{id,carrier:'中通快递',tracking:'LATER'});
  assert.equal(getPurchase().parcels.length,2);
  assert.equal(purchaseState(getPurchase()),'待物流更新');
});

test('tracking recovers a legacy in-transit parcel without changing a warehouse receipt',()=>{
  const state=initialState();
  const po=state.purchases.find(purchase=>purchase.parcels.some(parcel=>parcel.status==='运输中'));
  const transport=po.parcels.find(parcel=>parcel.status==='运输中');
  delete transport.trackingStartedAt;
  const historical=state.purchases.find(purchase=>purchase.parcels.some(parcel=>parcel.status==='已实收'));
  const updated=advanceInboundTracking(state,Date.parse('2026-12-10T09:00:00+08:00'));
  const parcel=updated.purchases.find(purchase=>purchase.id===po.id).parcels.find(parcel=>parcel.id===transport.id);
  assert.equal(parcel.status,'待实收');
  assert.equal(parcel.trackingEvents.at(-1).label,'已签收');
  assert.deepEqual(parcel.rows,transport.rows);
  assert.equal(updated.purchases.find(purchase=>purchase.id===historical.id),historical);
});

test('multiple matching parcels offer a choice and a fully assigned purchase offers parcel actions', () => {
  const first=shipment('IN-1','运输中');
  const second=shipment('IN-2','运输中');
  const received=shipment('IN-3','已实收');
  const po=purchase(first,second,received);
  assert.deepEqual(inboundAction(po),{label:'查看来货包裹',kind:'purchase',id:'PO-1'});
  assert.deepEqual(inboundAction(po,{status:'已实收'}),{label:'查看实收记录',kind:'parcel',id:'IN-3'});
});
