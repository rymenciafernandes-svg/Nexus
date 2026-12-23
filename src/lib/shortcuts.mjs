export const shortcuts={d:'fuel-quality',r:'purchase-order',u:'schedules',p:'schedules-convenience',t:'commercial-market'}
export function shortcut(event){
 if(event.defaultPrevented||event.isComposing||event.shiftKey||event.metaKey||!event.ctrlKey||event.getModifierState?.('AltGraph'))return
 if(event.target?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"],dialog,[role="dialog"]'))return
 const key=event.key.toLowerCase()
 return Object.hasOwn(shortcuts,key)?shortcuts[key]:undefined
}
