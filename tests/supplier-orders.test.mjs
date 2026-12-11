import assert from 'node:assert/strict';
import test from 'node:test';
import {apply,initialState} from '../src/domain.js';
import {migratePurchaseNumbers} from '../src/supplier-orders.js';

test('legacy purchase references and logs migrate while same-number suppliers stay separate',()=>{
  const state=initialState();
  delete state.supplierOrderNumbersOnly;
  const first=state.purchases.find(purchase=>purchase.external==='38412090001');
  const second=state.purchases.find(purchase=>purchase.external==='38412090004');
  Object.assign(first,{id:'PO-1209-01',external:'0987'});
  Object.assign(second,{id:'PO-0108',external:'0987'});
  state.issues[0].replacement=second.id;
  state.approvedProcurement={orders:[{items:[{purchases:[{hostPurchaseId:first.id}]}]}]};
  state.events=[
    {action:'记录供应商确认',target:second.id,detail:'确认交期'},
    {action:'登记采购',target:second.id,detail:'青禾亚克力 · 0987'},
    {action:'登记采购',target:'PO-0109',detail:'山岚制品 · RETIRED'},
  ];

  assert.equal(migratePurchaseNumbers(state),state);
  assert.notEqual(first.id,second.id);
  assert.ok([first,second].every(purchase=>!purchase.id.startsWith('PO-')));
  assert.equal(state.issues[0].replacement,second.id);
  assert.equal(state.approvedProcurement.orders[0].items[0].purchases[0].hostPurchaseId,first.id);
  assert.deepEqual(state.events.map(event=>event.target),['0987','0987','RETIRED']);
  const migratedId=first.id;
  migratePurchaseNumbers(state);
  assert.equal(first.id,migratedId);

  const updated=apply(state,'waybill',{
    id:second.id,carrier:'顺丰速运',tracking:'SUPPLIER-0987',
  });
  assert.equal(updated.purchases.find(purchase=>purchase.id===first.id).parcels.length,1);
  assert.equal(updated.purchases.find(purchase=>purchase.id===second.id).parcels[0].tracking,'SUPPLIER-0987');
  assert.deepEqual(updated.purchases.find(purchase=>purchase.id===second.id).parcels[0].rows,[]);
});
