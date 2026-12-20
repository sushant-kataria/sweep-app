// Set NEXT_PUBLIC_SWEEP_UI=classic and rebuild to restore all original surfaces.
export const flowDesign = process.env.NEXT_PUBLIC_SWEEP_UI !== 'classic';

export function SweepField({ activity = 0 }: { activity?: number }) {
  const period = 12 - Math.min(6, activity);
  return (
    <div className="sweep-field" aria-hidden="true">
      <svg style={{ animationDuration: `${period}s` }} viewBox="0 0 1100 260" preserveAspectRatio="none" fill="none" stroke="currentColor">
        {Array.from({ length: 38 }, (_, i) => (
          <path key={i} d={`M-10 ${60 + i*4} C360 ${-90+i*7} 440 ${420-i*7} 720 ${145-i*2} S990 ${120+i*6} 1130 ${30+i*3}`} />
        ))}
      </svg>
    </div>
  );
}
