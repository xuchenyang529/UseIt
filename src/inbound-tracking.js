const trackingTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Shanghai', dateStyle:'short', timeStyle:'medium',
});
const trackingSteps = [
  {after:5000, label:'已揽收', detail:'承运商已揽收包裹。'},
  {after:14000, label:'运输中', detail:'包裹正在运往收货仓。'},
  {after:32000, label:'已签收', detail:'承运商标记包裹已签收，等待仓库实收质检。'},
];

export const parcelInTransit = parcel => ['待物流更新','运输中'].includes(parcel.status);

export function expectedInboundArrival(purchase) {
  const remaining=purchase.parcels.filter(parcelInTransit);
  return remaining.length&&remaining.every(parcel=>parcel.carrierEta)
    ? remaining.map(parcel=>parcel.carrierEta).sort().at(-1)
    : undefined;
}

function updateParcelTracking(parcel, now) {
  const previous=parcel.trackingEvents??[];
  if (previous.at(-1)?.label==='已签收') return parcel;
  if (!parcel.trackingStartedAt&&!parcelInTransit(parcel)) return parcel;

  const legacyStart=Date.parse(parcel.at?.replace(' ','T')+'+08:00');
  const startedAt=parcel.trackingStartedAt??(Number.isFinite(legacyStart)?legacyStart:now);
  // Give each demo waybill its own delivery time, including ones registered together.
  const stagger=Array.from(parcel.carrier+parcel.tracking).reduce((sum,char)=>sum+char.codePointAt(0),0)%9*1000;
  const events=trackingSteps.map(({after,label,detail},index)=>{
    const time=startedAt+after+(index===trackingSteps.length-1?stagger:0);
    return {label,detail,time,at:trackingTime.format(time)};
  });
  const reached=events.filter(event=>event.time<=now);
  if (reached.length===previous.length&&parcel.trackingStartedAt===startedAt) return parcel;

  const last=reached.at(-1);
  const signed=last?.label==='已签收';
  return {
    ...parcel, trackingStartedAt:startedAt, trackingEvents:reached,
    carrierEta:last&&!signed?events.at(-1).at:undefined,
    ...(parcelInTransit(parcel)&&last?{status:signed?'待实收':'运输中',at:last.at}:{}),
  };
}

export function advanceInboundTracking(state, now=Date.now()) {
  let changed=false;
  const purchases=state.purchases.map(purchase=>{
    const parcels=purchase.parcels.map(parcel=>updateParcelTracking(parcel,now));
    if (parcels.every((parcel,index)=>parcel===purchase.parcels[index])) return purchase;
    changed=true;
    return {...purchase,parcels};
  });
  return changed?{...state,purchases}:state;
}
