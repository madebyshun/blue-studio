export function BlueMark({size=30}:{size?:number}){
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="34" height="34" rx="10" fill="currentColor" />
      <rect x="9.5" y="9.5" width="21" height="21" rx="5.5" stroke="var(--bloom-center,#fff)" strokeWidth="2.5" strokeOpacity="0.92" />
      <rect x="15.5" y="15.5" width="9" height="9" rx="2.5" fill="var(--bloom-center,#fff)" />
    </svg>
  );
}
export default BlueMark;
