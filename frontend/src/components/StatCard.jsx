import React from 'react';
import LocalizedText from './LocalizedText';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

// One arrow, rotated for 'down'; 'flat' shows the label alone.
const trendRotation = { up: '', down: 'rotate-90', flat: null };
const trendStyles = { up: 'text-success-700', down: 'text-danger-700', flat: 'text-slate-500' };

/**
 * Number-first statistic. Optional: `hint` (small context line), `delta` (kept for older callers),
 * `trend` ('up' | 'down' | 'flat') with `trendLabel`, and `to` to make the whole card a link.
 * `color` is accepted for compatibility and tints the optional icon.
 */
export default function StatCard({ label, value, delta, hint, icon: Icon, color, trend, trendLabel, to }) {
  const showTrend = Boolean(trend && trend in trendRotation);
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600"><LocalizedText text={label} /></p>
        {Icon && (
          <span className={clsx('flex h-8 w-8 items-center justify-center rounded-md', color || 'bg-paper-sunken text-slate-600')}>
            <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold leading-none text-slate-950 tabular-nums">{value}</p>
      {(hint || delta) && <p className="mt-2 truncate text-xs font-medium text-slate-500">{hint || delta}</p>}
      {showTrend && (
        <p className={clsx('mt-2 flex items-center gap-1 text-xs font-semibold', trendStyles[trend])}>
          {trendRotation[trend] !== null && <ArrowUpRight size={14} className={trendRotation[trend]} aria-hidden="true" />}
          {trendLabel}
        </p>
      )}
      {to && (
        <ArrowRight
          size={16}
          className="absolute bottom-4 right-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700"
          aria-hidden="true"
        />
      )}
    </>
  );
  const classes = 'group relative flex min-h-[112px] flex-1 flex-col rounded-lg border border-line bg-white p-4';
  return to ? (
    <Link to={to} className={clsx(classes, 'link-card')}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
