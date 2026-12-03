import {useState, type ComponentProps} from 'react';
import {NextSessionBoard} from './NextSessionBoard';
import {WorkspaceSlot} from './WorkspaceSlot';
import {savedPlanExample} from './saved-plan-example';

type Props=Pick<ComponentProps<typeof NextSessionBoard>,'runs'|'feeds'|'mode'|'status'|'onOpen'>;

export function SavedPlanWorkspace(props:Props) {
  const [preview,setPreview]=useState(false);
  return <>
    <div className="saved-plan-switch">
      <button type="button" className="button ghost" onClick={()=>setPreview(value=>!value)}>
        {preview?'Về nhật ký của tôi':'Thử ví dụ hậu kiểm'}
      </button>
    </div>
    <WorkspaceSlot name="saved-plans-journal" active={!preview}><NextSessionBoard {...props}/></WorkspaceSlot>
    {preview&&<NextSessionBoard runs={savedPlanExample.runs} feeds={savedPlanExample.feeds} mode="demo"
      initialRunId={savedPlanExample.startRun} preview onOpen={props.onOpen}/>}
  </>;
}
