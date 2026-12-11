import assert from 'node:assert/strict';
import test from 'node:test';
import {inboundAction} from '../src/shipping-workflow.js';

const shipment = (id, status) => ({id, tracking:id, status, rows:[{line:'ITEM-1',qty:1}]});
const purchase = (...parcels) => ({id:'PO-1', rows:[{line:'ITEM-1',qty:3}], parcels});

test('a matching waybill opens its parcel even when other units need registration', () => {
  const po = purchase(shipment('IN-1','运输中'), shipment('IN-2','待实收'));
  assert.deepEqual(inboundAction(po,{query:' in-1 '}),{label:'处理到仓',kind:'parcel',id:'IN-1'});
  assert.deepEqual(inboundAction(po,{status:'待登记运单'}),{label:'登记来货运单',kind:'waybill',id:'PO-1'});
  assert.deepEqual(inboundAction(po),{label:'实收质检',kind:'receive',id:'IN-2'});
});

test('multiple matching parcels offer a choice and a fully assigned purchase offers parcel actions', () => {
  const first=shipment('IN-1','运输中');
  const second=shipment('IN-2','运输中');
  const received=shipment('IN-3','已实收');
  const po=purchase(first,second,received);
  assert.deepEqual(inboundAction(po),{label:'查看来货包裹',kind:'purchase',id:'PO-1'});
  assert.deepEqual(inboundAction(po,{status:'已实收'}),{label:'查看实收记录',kind:'parcel',id:'IN-3'});
});
