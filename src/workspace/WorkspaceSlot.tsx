import {Component,Suspense,useRef,type ReactNode} from 'react';

/** Isolate failed chunk loads so another workspace (including unsaved work) remains usable. */
export class ScreenBoundary extends Component<{children:ReactNode}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(this.state.failed)return <section className="panel analysis-status" role="alert">
      Không mở được màn hình này. Kiểm tra kết nối và lưu công việc trước khi tải lại.
      <button className="button ghost" onClick={()=>window.location.reload()}>Tải lại trang</button>
    </section>;
    return <Suspense fallback={<div className="panel analysis-status" role="status">Đang tải màn hình…</div>}>
      {this.props.children}
    </Suspense>;
  }
}

/** A hidden workspace keeps its filters, position and any ongoing worker jobs. */
export function WorkspaceSlot({active,background=false,name,children}:{
  active:boolean; background?:boolean; name:string; children:ReactNode;
}){
  const visited=useRef(active||background);
  if(active||background)visited.current=true;
  return visited.current?<div className="workspace-slot" data-workspace={name} hidden={!active} inert={!active}>
    <ScreenBoundary>{children}</ScreenBoundary>
  </div>:null;
}
