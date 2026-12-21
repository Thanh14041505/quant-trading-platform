import { runAblation } from '../strategy-lab/backtest';
import { compute } from './matrix';
self.onmessage = ({ data }) => {
  try {
    const { symbol, feed, benchmark, settings, options, frames, detail } = data;
    const result = compute(symbol, feed, benchmark, settings, options, frames, detail, (n) =>
      self.postMessage({ progress: n }),
    );
    if (data.experiment && result.selected)
      result.selected.row.ablation = runAblation(symbol, feed, benchmark, settings, options);
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
