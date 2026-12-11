import assert from 'node:assert/strict';
import test from 'node:test';
import {addFulfillmentSamples,apply,initialState,stockRows} from '../src/domain.js';
import {projectApprovedOrders} from '../src/approved-procurement/state.js';

test('Shop made-to-order lines retain their source while reserved stock stays out of procurement',()=>{
  const state=initialState();
  state.orders=state.orders.filter(order=>order.id!=='DEMO-10131');
  addFulfillmentSamples(state);
  addFulfillmentSamples(state);
  const orders=projectApprovedOrders(state,[]);
  const shopLines=orders.flatMap(order=>order.items).filter(item=>item.source==='Shop');
  assert.deepEqual(shopLines.map(item=>item.name),['山海纪念挂件']);
  assert.equal(stockRows(state).find(row=>row.sku==='SHOP-AC-01').occupied,3);
});

test('receiving in either workspace updates the same parcel without repeating receipt',()=>{
  const orderId='DEMO-10119';
  const reference='BRIDGE-TEST';
  let state=initialState();
  const incoming=projectApprovedOrders(state,[]);
  const order=incoming.find(order=>order.id===orderId);
  for (const item of order.items) {
    item.purchases=[{
      reference,supplier:'青禾亚克力',qty:item.qty,version:1,totalMinor:1000,currency:'USD',
      parcels:[{carrier:'顺丰',tracking:'BRIDGE-WAYBILL',sentQty:item.qty}],
    }];
  }
  order.items[0].purchases[0].parcels[0].receipt={receivedQty:3,qualifiedQty:3,location:'A-02'};
  state=apply(state,'approved-procurement-orders',{orders:incoming});
  const purchase=state.purchases.find(row=>row.external===reference);
  assert.equal(purchase.currency,'USD');
  const parcel=purchase.parcels[0];
  assert.equal(parcel.status,'待实收');
  assert.equal(parcel.rows[0].good,3);
  assert.equal(parcel.rows[1].good,undefined);

  state=apply(state,'receive',{id:parcel.id,rows:[{line:order.items[1].id,good:1,bad:0,location:'C-01'}]});
  const projected=projectApprovedOrders(state,[]);
  const updated=projected.find(order=>order.id===orderId);
  assert.equal(updated.items[1].purchases[0].parcels[0].receipt.location,'C-01');
  state=apply(state,'approved-procurement-orders',{orders:projected});
  assert.equal(state.purchases.find(row=>row.external===reference).parcels[0].id,parcel.id);
  assert.equal(state.ledger.filter(row=>row.type==='质检入库'&&row.target===parcel.id).length,2);
  assert.equal(stockRows(state).filter(row=>row.order===orderId).reduce((sum,row)=>sum+row.occupied,0),4);

  state=apply(state,'pack',{id:orderId,checked:true});
  state=apply(state,'ship',{id:state.outbound[0].id,carrier:'顺丰速运',tracking:'OUT-BRIDGE-1'});
  assert.equal(projectApprovedOrders(state,[]).find(order=>order.id===orderId).outbound,'OUT-BRIDGE-1');
});

test('correcting one line leaves the other line attached to the original purchase',()=>{
  const state=initialState();
  const original=state.purchases.find(row=>row.external==='38412090001');
  const incoming=projectApprovedOrders(state,[]);
  const item=incoming.find(order=>order.id==='DEMO-10129').items[0];
  item.purchases[0].reference='CORRECTED-REFERENCE';
  const updated=apply(state,'approved-procurement-orders',{orders:incoming});
  assert.equal(updated.purchases.find(row=>row.external===original.external).id,original.id);
  assert.notEqual(updated.purchases.find(row=>row.external==='CORRECTED-REFERENCE').id,original.id);
});
