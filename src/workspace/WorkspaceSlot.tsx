import {useRef} from 'react';
import type {ReactNode} from 'react';
/** Lazy first mount, stable lifetime afterwards. Hiding a view is not cancelling its work. */
export function WorkspaceSlot({active,name,children}:{active:boolean;name:string;children:ReactNode}){
 const visited=useRef(active);if(active)visited.current=true;
 return visited.current?<div className="workspace-slot" data-workspace={name} hidden={!active} inert={!active}>{children}</div>:null;
}
