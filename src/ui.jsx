import React, { useEffect, useId, useRef } from 'react';
import {
  Activity, Archive, ArrowDownLeft, ArrowDownToLine, ArrowRight, ArrowUpRight, Box, Boxes, Check,
  ChevronDown, ChevronLeft, ChevronRight, HelpCircle, ClipboardList, FileText, History, LayoutGrid,
  Columns, ListFilter, Menu, Package, PackageCheck, RefreshCw, Search, ShoppingBag, SlidersHorizontal,
  Truck, Undo2, Warehouse, X, AlertCircle, MapPin, Inbox, ScanLine, ExternalLink, Plus,
} from 'lucide-react';

const icons = {
  activity:Activity, archive:Archive, inbound:ArrowDownLeft, download:ArrowDownToLine, arrow:ArrowRight,
  external:ArrowUpRight, box:Box, boxes:Boxes, check:Check, down:ChevronDown, left:ChevronLeft,
  right:ChevronRight, help:HelpCircle, clipboard:ClipboardList, file:FileText, history:History,
  overview:LayoutGrid, filter:ListFilter, columns:Columns, menu:Menu, package:Package, packed:PackageCheck,
  refresh:RefreshCw, search:Search, orders:ShoppingBag, settings:SlidersHorizontal, truck:Truck,
  return:Undo2, warehouse:Warehouse, close:X, alert:AlertCircle, pin:MapPin, inbox:Inbox, scan:ScanLine,
  link:ExternalLink, plus:Plus,
};
export const Icon = ({name,size=16,...props}) => {
  const Component=icons[name];
  return Component?<Component size={size} strokeWidth={1.7} aria-hidden="true" {...props}/>:null;
};
export function Button({ icon, children, primary, quiet, className='', type='button', ...props }) {
  return <button type={type} className={['button',primary?'primary':'',quiet?'quiet':'',className].join(' ')} {...props}>{icon&&<Icon name={icon}/>} {children}</button>;
}
export const stageTone = label => {
  if (['已齐套','已实收','已签收','已寄出','已有现货','已发货','已关闭','已通过','已打包','可采购','已支付'].includes(label)) return 'green';
  if (['制作中','运输中','已采购','待打包','已发包','补单中'].includes(label)) return 'blue';
  if (['待接单','待审核','待实收','部分实收','待复核','待登记运单','待物流更新','待发货','待处理','已下载 · 待发','待确认'].includes(label)) return 'amber';
  if (['需处理','已驳回','实收有差异','有异常'].includes(label)) return 'red';
  return 'gray';
};
export const Chip = ({children,tone}) => <span className={'chip '+(tone||stageTone(children))}><i/>{children}</span>;
export const Tag = ({children}) => <span className="tag">{children}</span>;
export const Muted = ({children}) => <small className="muted sub">{children}</small>;
export const LinkButton = ({children,onClick}) => <button type="button" className="text-link" onClick={onClick}>{children}</button>;
export const CellDate = ({value}) => value?<><span className="time">{value.split(' ')[0].replaceAll('-','/')}</span><Muted>{value.split(' ')[1]}</Muted></>:<span className="muted">—</span>;
export function Select({options,placeholder,...props}) {
  return <span className="select-wrap"><select {...props}>{placeholder&&<option value="">{placeholder}</option>}{options.map(option=>typeof option==='string'?<option key={option}>{option}</option>:<option value={option.value} key={option.value}>{option.label}</option>)}</select><Icon name="down" size={14}/></span>;
}
export function Field({label,children}) {
  const id=useId();
  return <div className="field"><label htmlFor={id}>{label}</label>{React.cloneElement(children,{id})}</div>;
}
export function FilterForm({children,onSubmit,onReset,refresh,label='筛选',hint,query='查询',count,extra}) {
  return <form className="filters" onSubmit={e=>{e.preventDefault();onSubmit();}}>
    <div className="filter-head"><Icon name="filter"/><strong>{label}</strong>{hint&&<span className="muted">{hint}</span>}{extra&&<div className="auto">{extra}</div>}</div>
    <div className="filter-fields">{children}</div>
    <div className="table-toolbar"><span className="muted">{count}</span><div className="actions">
      <Button onClick={onReset}>重置</Button>{refresh&&<Button icon="refresh" onClick={refresh}>刷新</Button>}
      <Button primary type="submit" icon="search">{query}</Button>
    </div></div>
  </form>;
}
export function Table({columns,children,empty='暂无匹配记录',width='',label='结果列表'}) {
  const populated=React.Children.toArray(children).length>0;
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={label}><table style={width?{minWidth:width}:undefined}>
    <thead><tr>{columns.map((col,index)=><th scope="col" key={index}>{col}</th>)}</tr></thead>
    <tbody>{populated?children:<tr><td colSpan={columns.length}><div className="empty"><Icon name="inbox" size={24}/><p>{empty}</p></div></td></tr>}</tbody>
  </table></div>;
}
export function Tabs({items,value,onChange,label='筛选状态'}) {
  return <div className="tabs" role="group" aria-label={label}>{items.map(item=>{
    const [key,count]=Array.isArray(item)?item:[item];
    return <button type="button" key={key} aria-pressed={value===key} className={value===key?'active':''} onClick={()=>onChange(key)}>{key}{count!==undefined&&<span>{count}</span>}</button>;
  })}</div>;
}
export const Panel = ({children,className=''}) => <section className={'panel '+className}>{children}</section>;
export const PanelTitle = ({children,aside,icon}) => <div className="panel-title"><h2>{icon&&<Icon name={icon}/>} {children}</h2>{aside}</div>;
export const Details = ({items}) => <dl className="details">{items.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value??'—'}</dd></div>)}</dl>;
export function Metrics({items}) {
  return <div className="metrics">{items.map(({label,value,unit='单',icon,tone='gray',caption,action,active})=>{
    const Component=action?'button':'div';
    return <Component type={action?'button':undefined} className={'metric '+(active?'selected':'')} key={label} onClick={action} aria-pressed={action?Boolean(active):undefined}>
      <span className={'metric-icon '+tone}><Icon name={icon} size={17}/></span><span className="metric-label">{label}</span>
      <span className="metric-value">{value}<small>{unit}</small></span>{caption&&<span className="metric-caption">{caption}</span>}
    </Component>;
  })}</div>;
}
export function ProductMark({category}) {
  const hue=({挂件:'peach',立牌:'blue',书签:'lilac',行李牌:'peach',磁贴:'blue',相框:'lilac',徽章:'peach',钥匙扣:'blue'})[category]||'blue';
  return <span className={'product-mark '+hue} aria-hidden="true">{category?.slice(-1)||'品'}</span>;
}
export function Modal({title,subtitle,children,onClose,drawer=false,wide=false,onBack}) {
  const ref=useRef(null);
  useEffect(()=>{
    const el=ref.current;
    const oldFocus=document.activeElement;
    el.showModal();
    return ()=>{el.close();if(oldFocus instanceof HTMLElement&&oldFocus.isConnected)oldFocus.focus();};
  },[]);
  return <dialog ref={ref} className={drawer?'drawer '+(wide?'wide':''):'modal '+(wide?'wide':'')} aria-labelledby="overlay-title"
    onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===ref.current)onClose();}}>
    <div className="dialog-shell">
      <header className="dialog-head">{onBack&&<Button icon="left" quiet aria-label="返回上一步" onClick={onBack}/>}<div><h2 id="overlay-title">{title}</h2>{subtitle&&<Muted>{subtitle}</Muted>}</div>
        <Button icon="close" quiet className="auto" aria-label="关闭" onClick={onClose}/></header>
      {children}
    </div>
  </dialog>;
}
export const Info = ({children,icon='help',tone=''}) => <div className={'notice '+tone}><Icon name={icon}/><div>{children}</div></div>;
export const money = value => '¥'+Number(value).toFixed(2);
export const match = (query, ...fields) => fields.flat().filter(Boolean).some(value=>String(value).toLowerCase().includes(query.trim().toLowerCase()));
