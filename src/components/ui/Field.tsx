import { Children, Fragment, type ComponentPropsWithRef, type ReactElement, type ReactNode, cloneElement, isValidElement, useCallback, useEffect, useId, useImperativeHandle, useRef, useState, useLayoutEffect, type KeyboardEvent, type CSSProperties } from 'react'

import clsx from 'clsx'
import { twMerge } from 'tailwind-merge'
import { createPortal } from 'react-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'

export const inputClass = clsx(
  'ui-input w-full rounded-field border border-border-strong bg-surface-card px-3.5 text-[14px] leading-6 text-text-primary outline-none transition-[border-color,background-color]',
  'placeholder:text-text-tertiary',
  'aria-[invalid=true]:border-error-red disabled:bg-background-warm disabled:text-text-tertiary',
)
type FieldChild = { id?: string; required?: boolean; 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false' }
export function Field({ label, hint, error, htmlFor, required, children }: {
  label: ReactNode; hint?: string; error?: string; htmlFor?: string; required?: boolean; children: ReactNode
}) {
  const generatedId = useId()
  const element = isValidElement<FieldChild>(children) ? children : undefined
  const resolvedFor = htmlFor ?? element?.props.id ?? (element ? generatedId : undefined)
  const messageId = resolvedFor ? resolvedFor + '-msg' : undefined
  const message = error || hint
  const overrides: FieldChild = {}
  if (element && element.props.id !== resolvedFor && resolvedFor) overrides.id = resolvedFor
  if (message) overrides['aria-describedby'] = [element?.props['aria-describedby'], messageId].filter(Boolean).join(' ')
  if (error) overrides['aria-invalid'] = true
  if (required !== undefined) overrides.required = required
  return <div className="ui-field" data-state={error ? 'invalid' : undefined} data-required={required || element?.props.required || undefined}>
    <label htmlFor={resolvedFor} className="mb-1.5 block text-[13px] font-semibold text-text-primary">{label}</label>
    {element ? cloneElement(element as ReactElement<FieldChild>, overrides) : children}
    {message && <p id={messageId} className={clsx('mt-1.5 text-[12px] leading-snug', error ? 'font-semibold text-error-red' : 'text-text-secondary')}>{message}</p>}
  </div>
}
type ControlOptions = { invalid?: boolean; unstyled?: boolean; density?: "standard" | "compact" }
export function Input({ invalid, unstyled, className, density, ...rest }: ComponentPropsWithRef<'input'> & ControlOptions) {
  return <input {...rest} data-ui="input" data-density={density ?? (["number", "date", "time", "datetime-local"].includes(rest.type ?? "") ? "compact" : "standard")} aria-invalid={invalid || rest['aria-invalid'] || undefined} className={unstyled ? className : twMerge(inputClass, 'min-h-11', className)} />
}
export function Textarea({ invalid, unstyled, className, density, ...rest }: ComponentPropsWithRef<'textarea'> & ControlOptions) {
  return <textarea {...rest} data-ui="textarea" data-density={density ?? "standard"} aria-invalid={invalid || rest['aria-invalid'] || undefined} className={unstyled ? className : twMerge(inputClass, 'py-2.5 min-h-24', className)} />
}
type SelectOption = { value: string; label: ReactNode; disabled?: boolean }
type OptionProps = { value?: string | number; children?: ReactNode; disabled?: boolean; label?: string }
function selectOptions(children: ReactNode): SelectOption[] {
  return Children.toArray(children).flatMap(node => {
    if (!isValidElement<OptionProps>(node)) return []
    if (node.type === Fragment || node.type === 'optgroup') return selectOptions(node.props.children)
    if (node.type !== 'option') return []
    const label = node.props.label ?? node.props.children
    return [{ value: String(node.props.value ?? label ?? ''), label, disabled: node.props.disabled }]
  })
}
type SelectChange = { target: { value: string }; currentTarget: { value: string } }
export type SelectProps = Omit<ComponentPropsWithRef<'button'>, 'onChange' | 'defaultValue' | 'value' | 'children' | 'type'> & ControlOptions & {
  children?: ReactNode; required?: boolean; readOnly?: boolean; autoComplete?: string;
  value?: string | number; defaultValue?: string | number;
  onChange?: (event: SelectChange) => void; onValueChange?: (value: string) => void;
}
/** One accessible custom listbox for the Admin. The actual choice is stored
 * in a regular form field for required validation and FormData, while the
 * visible button/list uses the shared theme. Focus stays on the combobox. */
export function Select({ invalid, unstyled: _unstyled, className, density, children, value, defaultValue,
  onChange, onValueChange, id, name, form, disabled, required, readOnly, autoComplete,
  ref: externalRef, ...rest }: SelectProps) {
  const options = selectOptions(children)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const hidden = useRef<HTMLInputElement>(null)
  useImperativeHandle(externalRef, () => trigger.current!, [])
  const generated = useId()
  const triggerId = id ?? generated
  const listId = triggerId + '-options'
  const first = options.findIndex(option => !option.disabled)
  const initialValue = defaultValue !== undefined ? String(defaultValue) : options[first]?.value ?? ''
  const [uncontrolled, setUncontrolled] = useState(initialValue)
  const selected = value !== undefined ? String(value) : uncontrolled
  const selectionIndex = options.findIndex(option=>option.value===selected)
  const [openRequested, setOpen] = useState(false)
  const open = openRequested && !disabled && !readOnly
  // Controlled disabled/read-only changes also close any prior interactive popup.
  if (openRequested && (disabled || readOnly)) setOpen(false)
  const [active, setActive] = useState(-1)
  const [nativeInvalid,setNativeInvalid] = useState(false)
  const [portalStyle,setPortalStyle] = useState<CSSProperties>({})
  const [portalContainer,setPortalContainer] = useState<HTMLElement|null>(null)
  const typeahead = useRef({value:'',at:0})
  const bad = invalid || rest['aria-invalid'] || nativeInvalid || undefined
  const choose = (index:number) => {
    const option=options[index]
    if(!option || option.disabled || disabled || readOnly)return
    if(value===undefined)setUncontrolled(option.value)
    setNativeInvalid(false)
    if(option.value!==selected) {
      onValueChange?.(option.value)
      const target={value:option.value}; onChange?.({target,currentTarget:target})
    }
    setOpen(false)
    trigger.current?.focus({preventScroll:true})
  }
  const optionCount=options.length
  const position = useCallback(() => {
    const node=trigger.current
    if(!node)return
    const rect=node.getBoundingClientRect(), viewportWidth=window.innerWidth, viewportHeight=window.innerHeight
    const pad=8,gap=8, width=Math.min(Math.max(rect.width,160),viewportWidth-pad*2)
    const below=viewportHeight-rect.bottom-gap-pad,above=rect.top-gap-pad
    const target=Math.min(320,optionCount*43+12)
    const flip=below<target && above>below
    setPortalStyle({position:'fixed',left:Math.max(pad,Math.min(rect.left,viewportWidth-pad-width)),width,maxHeight:Math.max(40,Math.min(320,flip?above:below)),...(flip?{bottom:viewportHeight-rect.top+gap}:{top:rect.bottom+gap})})
  },[optionCount])
  const start = () => {
    if(disabled||readOnly)return
    setPortalContainer(trigger.current?.closest<HTMLElement>('[role="dialog"],dialog[open]') ?? document.body)
    setActive(selectionIndex>=0 && !options[selectionIndex]?.disabled ? selectionIndex:first)
    typeahead.current={value:'',at:0}; position(); setOpen(true)
  }
  useLayoutEffect(()=>{
    if(!open)return
    // Reposition on all ancestor scrolls, including scrollable modal panels.
    position()
    const outside=(event:PointerEvent)=>{if(event.target instanceof Node && !trigger.current?.contains(event.target) && !list.current?.contains(event.target))setOpen(false)}
    window.addEventListener('resize',position)
    window.addEventListener('scroll',position,true)
    document.addEventListener('pointerdown',outside,true)
    return()=>{window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);document.removeEventListener('pointerdown',outside,true)}
  },[open,position])
  useLayoutEffect(()=>{
    if(!open||active<0)return
    const scroll=list.current,option=document.getElementById(listId+'-'+active)
    if(!scroll||!option)return
    const lo=option.offsetTop, hi=lo+option.offsetHeight
    if(lo<scroll.scrollTop)scroll.scrollTop=lo
    if(hi>scroll.scrollTop+scroll.clientHeight)scroll.scrollTop=hi-scroll.clientHeight
  },[open,active,listId])
  useEffect(()=>{
    const owner=hidden.current?.form
    if(!owner)return
    const reset=()=>{if(value===undefined)setUncontrolled(initialValue);setNativeInvalid(false);setOpen(false)}
    owner.addEventListener('reset',reset)
    return()=>owner.removeEventListener('reset',reset)
  },[value,initialValue,form])
  const move=(direction:number)=>{
    if(!options.length)return
    let i=active
    for(let n=0;n<options.length;n++){i=(i+direction+options.length)%options.length;if(!options[i].disabled){setActive(i);break}}
  }
  const keydown=(event:KeyboardEvent<HTMLButtonElement>)=>{
    rest.onKeyDown?.(event)
    if(event.defaultPrevented||disabled||readOnly)return
    if(event.key==='Tab'){setOpen(false);return}
    if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();setOpen(false);return}
    if(['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(event.key)){
      event.preventDefault()
      if(!open){start();return}
      if(event.key==='ArrowDown'||event.key==='ArrowUp')move(event.key==='ArrowDown'?1:-1)
      else if(event.key==='Home')setActive(first)
      else if(event.key==='End')setActive(options.reduce((last,option,index)=>option.disabled?last:index,-1))
      else choose(active)
      return
    }
    if(event.key.length===1 && !event.ctrlKey && !event.altKey && !event.metaKey){
      event.preventDefault()
      const now=Date.now(), next=(now-typeahead.current.at>700?'':typeahead.current.value)+event.key.toLowerCase()
      const repeated=next.length>1&&next.split('').every(ch=>ch===next[0]); const prefix=repeated?next[0]:next
      const matching=options.map((option,i)=>!option.disabled && String(option.label??'').toLowerCase().startsWith(prefix)?i:-1).filter(i=>i>=0)
      if(!open)start()
      typeahead.current={value:next,at:now}
      const search=repeated?(matching.find(i=>i>active)??matching[0]):matching[0]
      if(search!==undefined)setActive(search)
    }
  }
  return <>
    <button {...rest} type="button" ref={trigger} id={triggerId} data-ui="select" data-density={density ?? "standard"} data-field-name={name} data-popup-open={open?'':undefined}
      role="combobox" aria-controls={open?listId:undefined} aria-haspopup="listbox" aria-expanded={open} aria-activedescendant={open&&active>=0?listId+'-'+active:undefined}
      aria-required={required||undefined} aria-readonly={readOnly||undefined} aria-invalid={bad} disabled={disabled}
      onClick={event=>{rest.onClick?.(event);if(!event.defaultPrevented){if(open)setOpen(false);else start()}}}
      onBlur={event=>{rest.onBlur?.(event);if(event.relatedTarget && !list.current?.contains(event.relatedTarget))setOpen(false)}} onKeyDown={keydown}
      className={twMerge(inputClass, 'ui-select-trigger min-h-11 flex min-w-0 items-center justify-between gap-2 text-left', className)}>
      <span className="min-w-0 flex-1 truncate">{options[selectionIndex]?.label ?? <span className="text-text-tertiary">Select an option</span>}</span>
      <span className="ui-select-icon"><HugeiconsIcon icon={AppIcons.down} size={16} strokeWidth={1.8} aria-hidden /></span>
    </button>
    <input ref={hidden} type="text" name={name} form={form} value={selected} onChange={()=>{}} required={required} disabled={disabled}
      autoComplete={autoComplete??'off'} aria-hidden="true" tabIndex={-1} className="sr-only" data-select-form
      onInvalid={event=>{event.preventDefault();setNativeInvalid(true);trigger.current?.focus()}} />
    {open && portalContainer && createPortal(<div className="ui-select-positioner" style={portalStyle}>
      <div className="ui-select-popup" style={{width:'100%',maxHeight:portalStyle.maxHeight}}>
        <div ref={list} id={listId} role="listbox" aria-label="Options" className="ui-select-list" style={{maxHeight:Math.max(32,Number(portalStyle.maxHeight)-12)}}>
          {options.map((option,i)=><div key={option.value+'-'+i} id={listId+'-'+i} role="option" aria-selected={option.value===selected}
            aria-disabled={option.disabled||undefined} data-selected={option.value===selected?'':undefined} data-highlighted={i===active?'':undefined}
            data-disabled={option.disabled?'':undefined} className="ui-select-option" data-value={option.value}
            onMouseDown={event=>event.preventDefault()} onMouseMove={()=>{if(!option.disabled)setActive(i)}} onClick={()=>choose(i)}>
            <span className="min-w-0 flex-1 break-words">{option.label}</span>
            {option.value===selected&&<span className="ui-select-check"><HugeiconsIcon icon={AppIcons.check} size={16} strokeWidth={1.9} aria-hidden /></span>}
          </div>)}
        </div>
      </div>
    </div>,portalContainer)}
  </>
}
export function Checkbox({ indeterminate = false, ref: externalRef, ...props }: Omit<ComponentPropsWithRef<'input'>, 'type'> & { indeterminate?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  useImperativeHandle(externalRef, () => ref.current!, [])
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate }, [indeterminate])
  return <Input {...props} ref={ref} type="checkbox" unstyled aria-checked={indeterminate ? 'mixed' : props['aria-checked']} className={twMerge('ui-checkbox', props.className)} />
}
export function Switch({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <label className="ui-switch"><Input unstyled type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} /><span className="ui-switch-track" aria-hidden /><span>{label}</span></label>
}
