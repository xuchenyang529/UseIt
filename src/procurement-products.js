const sourceLabels = new Map([['画布', '画布'], ['做同款', '做同款'], ['shop', 'Shop']]);
const normalizeSource = value => sourceLabels.get(value?.trim().toLowerCase());

export function getProductSource(item, order) {
  return normalizeSource(item.source) ?? (item.sku ? 'Shop' : normalizeSource(order?.source));
}

export function groupShopProducts(orders) {
  const products = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      if (getProductSource(item, order) !== 'Shop') continue;

      const sku = item.sku?.trim();
      const key = sku ? 'sku:' + sku : 'line:' + item.id;
      if (!products.has(key)) {
        products.set(key, {
          key, sku, name:item.name, spec:item.spec, category:item.category,
          total:0, orders:new Map(),
        });
      }

      const product = products.get(key);
      product.total += item.qty;
      product.orders.set(order.id, (product.orders.get(order.id) ?? 0) + item.qty);
    }
  }
  return Array.from(products.values(), product => ({
    ...product,
    orders:Array.from(product.orders, ([id, qty]) => ({id, qty})),
  }));
}
