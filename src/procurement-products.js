const sourceLabels = new Map([['画布', '画布'], ['做同款', '做同款'], ['shop', 'Shop']]);
const normalizeSource = value => sourceLabels.get(value?.trim().toLowerCase());

export function getProductSource(item, order) {
  return normalizeSource(item.source) ?? (item.sku ? 'Shop' : normalizeSource(order?.source));
}
