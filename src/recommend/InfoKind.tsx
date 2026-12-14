import {informationKinds} from '../ui-semantics';

export function InfoKind({of}:{of:keyof typeof informationKinds}){
  return <small className="rc-kind" data-kind={of}>{informationKinds[of]} · </small>;
}
