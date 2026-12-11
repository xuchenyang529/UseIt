import {purchaseState} from './domain.js';

export function parcelAction(parcel) {
  switch (parcel.status) {
    case '运输中': return {label:'处理到仓',kind:'parcel',id:parcel.id};
    case '待实收': return {label:'实收质检',kind:'receive',id:parcel.id};
    default: return {label:'查看实收记录',kind:'parcel',id:parcel.id};
  }
}

export function inboundAction(purchase, {query='',status=''}={}) {
  const {id,parcels}=purchase;
  const register={label:'登记来货运单',kind:'waybill',id};
  const viewPackages={label:'查看来货包裹',kind:'purchase',id};
  const choose=matches=>matches.length===1?parcelAction(matches[0]):viewPackages;
  const byStatus=value=>parcels.filter(parcel=>parcel.status===value);
  const exact=parcels.filter(parcel=>parcel.tracking.toLowerCase()===query.trim().toLowerCase());

  if (exact.length) return choose(exact);
  if (!parcels.length) return register;
  const filtered=byStatus(status);
  if (filtered.length) return choose(filtered);
  const arrived=byStatus('待实收');
  if (arrived.length) return choose(arrived);
  const inTransit=byStatus('运输中');
  if (!inTransit.length&&purchaseState(purchase)==='部分实收') return {...register,label:'追加来货运单'};
  return choose(inTransit.length?inTransit:parcels);
}
