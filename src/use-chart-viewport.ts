import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent} from 'react';
import {chartRange, DEFAULT_CHART_WINDOW, MIN_CHART_WINDOW, panChart, zoomChart, type ChartViewport} from './chart-viewport';

type Point = {x:number; y:number};
type Gesture = {start:Point; viewport:ChartViewport; moved:boolean; distance?:number};
type Cursor = {index:number; y:number};

export function useChartViewport(total:number, axisWidth:number, chartKey:string) {
  const [requested, setRequested] = useState<ChartViewport>({count:DEFAULT_CHART_WINDOW, offset:0});
  const [cursor, setCursor] = useState<Cursor|null>(null);
  const [size, setSize] = useState({width:980, height:520});
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number,Point>());
  const gesture = useRef<Gesture|null>(null);
  const range = chartRange(total, requested);
  const left = 14;
  const right = size.width - (size.width < 520 ? 68 : axisWidth);
  const plotWidth = right - left;
  const hasCandles = total > 0;

  function choose(next:ChartViewport) {
    setRequested(next);
    setCursor(null);
  }

  function pan(bars:number) {
    setRequested(previous => panChart(total, previous, bars));
    setCursor(null);
  }

  function zoom(scale:number) {
    setRequested(previous => zoomChart(total, previous, scale, range.offset ? .5 : 1));
    setCursor(null);
  }

  useEffect(() => {
    setRequested(previous => ({count:previous.count, offset:0}));
    setCursor(null);
    pointers.current.clear();
    gesture.current = null;
    setDragging(false);
  },[chartKey]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!hasCandles || !svg) return;
    const observe = new ResizeObserver(([entry]) => {
      const {width, height} = entry.contentRect;
      if (width > 100 && height > 100) setSize({width:Math.round(width), height:Math.round(height)});
    });
    observe.observe(svg);
    return () => observe.disconnect();
  },[hasCandles]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event:WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return;
      const {left:svgLeft, width} = svg.getBoundingClientRect();
      const x = (event.clientX - svgLeft) / width * size.width;
      if (x < left || x > right || !event.deltaY) return;
      if (event.deltaY > 0 ? range.count===total : range.count<=MIN_CHART_WINDOW) return;
      event.preventDefault();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const amount = Math.min(.45, Math.max(.085, Math.abs(delta) / 400));
      setRequested(previous => zoomChart(total, previous, 1 + Math.sign(delta) * amount, (x - left) / plotWidth));
      setCursor(null);
    };
    svg.addEventListener('wheel', onWheel, {passive:false});
    return () => svg.removeEventListener('wheel', onWheel);
  },[left, plotWidth, right, size.width, range.count, total]);

  function point(event:PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {x:(event.clientX - rect.left) / rect.width * size.width, y:(event.clientY - rect.top) / rect.height * size.height};
  }

  function updateCursor(at:Point) {
    if (at.x < left || at.x > right || at.y < 0 || at.y > size.height - 24) {
      setCursor(null);
      return;
    }
    const index = Math.min(range.count - 1, Math.floor((at.x - left) / plotWidth * range.count));
    setCursor({index, y:at.y});
  }

  function startPointer(event:PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    const at = point(event);
    if (at.x < left || at.x > right) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, at);
    if (pointers.current.size === 1) {
      gesture.current = {start:at, viewport:range, moved:false};
      updateCursor(at);
      return;
    }
    const [a,b] = [...pointers.current.values()];
    gesture.current = {start:{x:(a.x + b.x) / 2, y:0}, viewport:range, moved:true, distance:Math.max(1,Math.abs(a.x - b.x))};
    setCursor(null);
    setDragging(true);
  }

  function movePointer(event:PointerEvent<SVGSVGElement>) {
    const at = point(event);
    const current = gesture.current;
    if (!current || !pointers.current.has(event.pointerId)) {
      if (!current && event.pointerType !== 'touch') updateCursor(at);
      return;
    }
    pointers.current.set(event.pointerId, at);
    if (current.distance != null && pointers.current.size === 2) {
      const [a,b] = [...pointers.current.values()];
      const midpoint = (a.x + b.x) / 2;
      const next = zoomChart(total, current.viewport, current.distance / Math.max(15,Math.abs(a.x - b.x)), (current.start.x - left) / plotWidth);
      setRequested(panChart(total, next, (midpoint - current.start.x) / plotWidth * next.count));
      return;
    }
    const distance = at.x - current.start.x;
    if (!current.moved && Math.abs(distance) < 4) {
      updateCursor(at);
      return;
    }
    if (!current.moved) {
      current.moved = true;
      setDragging(true);
      setCursor(null);
    }
    setRequested(panChart(total, current.viewport, distance / plotWidth * current.viewport.count));
  }

  function endPointer(event:PointerEvent<SVGSVGElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size === 0) {
      if (event.type !== 'pointerup' || gesture.current?.moved) setCursor(null);
      gesture.current = null;
      setDragging(false);
      return;
    }
    const [remaining] = pointers.current.values();
    gesture.current = {start:remaining, viewport:range, moved:true};
  }

  function onKeyDown(event:KeyboardEvent<SVGSVGElement>) {
    const bars = event.shiftKey ? Math.max(1,Math.round(range.count / 4)) : 1;
    switch (event.key) {
      case 'ArrowUp': case 'ArrowDown': {
        const direction=event.key==='ArrowUp'?1:-1;
        setCursor(previous=>({index:Math.max(0,Math.min(range.count-1,(previous?.index??range.count-1)+direction)),y:-1}));
        break;
      }
      case 'ArrowLeft': pan(bars); break;
      case 'ArrowRight': pan(-bars); break;
      case 'Home': choose({count:range.count, offset:total - range.count}); break;
      case 'End': choose({count:range.count, offset:0}); break;
      case '+': case '=': zoom(.8); break;
      case '-': zoom(1.25); break;
      default: return;
    }
    event.preventDefault();
  }

  return {
    range, size, left, right, cursor, choose, pan, zoom, dragging, svgRef,
    svgEvents:{
      onPointerDown:startPointer, onPointerMove:movePointer, onPointerUp:endPointer,
      onPointerCancel:endPointer, onLostPointerCapture:endPointer,
      onPointerLeave:() => { if (!gesture.current) setCursor(null); },
      onBlur:() => setCursor(null), onKeyDown,
    },
  };
}
