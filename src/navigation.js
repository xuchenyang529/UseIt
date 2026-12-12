export const navigation = [
  {id:'overview', title:'业务全景',icon:'overview', pages:[['overview','履约概览'],['sources','订单来源']]},
  {id:'orders', title:'订单管理',icon:'orders', pages:[['orders','订单列表'],['order-changes','审核与改单'],['order-exceptions','订单异常']]},
  {id:'procurement',title:'采购台',icon:'clipboard',pages:[['proc-pool','采购明细'],['suppliers','供应商档案']]},
  {id:'shipping',title:'收发货台',icon:'truck',pages:[['inbound','供应商来货'],['outbound','用户发货'],['in-issues','来货异常']]},
  {id:'inventory',title:'库存与仓储',icon:'warehouse',pages:[['stock','库存总览'],['locations','库位与齐套'],['ledger','库存流水与盘点']]},
  {id:'after',title:'售后管理',icon:'return',pages:[['after','售后工单']]},
  {id:'systems',title:'系统协同',icon:'settings',pages:[['systems','操作日志'],['rules','状态与联动规则']]},
];
export const allPages=navigation.flatMap(group=>group.pages);
export const descriptions={
  overview:'按岗位查看履约待办，按订单追踪当前进度。',
  sources:'画布、做同款、Shop 的实物订单统一进入订单管理。',
  orders:'跟进画布、做同款和 Shop 的实物订单，查看每件商品的采购、到仓与发货进度。',
  'order-changes':'审核发货前的客户地址变更，保留历史，并在待审核时暂停打包。',
  'order-exceptions':'查看影响整单交付的生产资料、到货及售后问题。',
  'proc-pool':'按商品准备生产资料、跟进供应商补件并批量登记采购。',
  suppliers:'按制品类别查找供应商，查看负责人和参考交期。',
  inbound:'以供应商订单号归集来货包裹，自动追踪物流，逐包清点、质检与入库。',
  outbound:'按客户订单拣货。整单商品全部合格入库后可打包发货。',
  'in-issues':'处理短少、破损和质检不良，跟进补单直至补齐。',
  stock:'查询订单专用库存与 Shop 现货，核对占用、可用、在途与隔离数量。',
  locations:'按库位找货，查看客户订单缺件与拣货位置。',
  ledger:'追溯入库、出库、调位和盘点调整，核对账实差异。',
  after:'记录取消、退款、退换货及物流服务，跟进处理结果。',
  systems:'查看原型内的业务操作、关联单据与处理结果。',
  rules:'核对单据关系、状态口径与跨工作台回写。',
};
