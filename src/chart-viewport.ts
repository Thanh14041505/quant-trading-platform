export interface ChartViewport {
  count: number;
  offset: number;
}

export const DEFAULT_CHART_WINDOW = 80;
export const MIN_CHART_WINDOW = 10;

export function chartRange(total:number, requested:ChartViewport) {
  const count = Math.max(Math.min(total, MIN_CHART_WINDOW), Math.min(total, Math.round(requested.count)));
  const offset = Math.max(0, Math.min(total - count, Math.round(requested.offset)));
  const end = total - offset;
  return {count, offset, start:end - count, end};
}

export function zoomChart(total:number, viewport:ChartViewport, scale:number, anchor:number):ChartViewport {
  const current = chartRange(total, viewport);
  const count = chartRange(total, {count:current.count * scale, offset:0}).count;
  if (count === current.count) return {count, offset:current.offset};
  const position = Math.max(0, Math.min(1, anchor));
  const end = current.start + current.count * position + count * (1 - position);
  const {offset} = chartRange(total, {count, offset:total - end});
  return {count, offset};
}

export function panChart(total:number, viewport:ChartViewport, bars:number):ChartViewport {
  const {count, offset} = chartRange(total, {count:viewport.count, offset:viewport.offset + bars});
  return {count, offset};
}

export function fitChart(total:number, first:number, last:number, padding:number):ChartViewport {
  const start = Math.max(0, first - padding);
  const end = Math.min(total, last + 1 + padding);
  const {count,offset} = chartRange(total, {count:end - start, offset:total - end});
  return {count,offset};
}
