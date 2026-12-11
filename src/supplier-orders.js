const formerPurchaseNumber = /^PO-\d+(?:-\d+)?$/;
const referenceEvents = new Set(['登记采购','登记补单','更正采购单']);

export function migratePurchaseNumbers(state) {
  if (state.supplierOrderNumbersOnly) return state;

  const migrated = new Map();
  for (const purchase of state.purchases) {
    if (!formerPurchaseNumber.test(purchase.id)) continue;
    migrated.set(purchase.id,purchase);
    purchase.id=crypto.randomUUID();
  }

  for (const issue of state.issues) {
    const purchase=migrated.get(issue.replacement);
    if (purchase) issue.replacement=purchase.id;
  }
  for (const order of state.approvedProcurement?.orders??[]) {
    for (const item of order.items) {
      for (const entry of item.purchases??(item.purchase?[item.purchase]:[])) {
        const purchase=migrated.get(entry.hostPurchaseId);
        if (purchase) entry.hostPurchaseId=purchase.id;
      }
    }
  }

  const references=new Map();
  for (const event of [...state.events].reverse()) {
    const previous=event.target;
    if (!formerPurchaseNumber.test(previous)) continue;
    if (referenceEvents.has(event.action)) {
      const separator=event.detail.indexOf(' · ');
      if (separator>=0) references.set(previous,event.detail.slice(separator+3));
    } else if (event.action!=='记录供应商确认') {
      continue;
    }
    event.target=references.get(previous)??migrated.get(previous)?.external??'—';
  }

  state.supplierOrderNumbersOnly=true;
  return state;
}
