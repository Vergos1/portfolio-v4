import type { Ref } from 'react';

export function MenuButton({ ref, open, controls, label, onClick }: {
  ref: Ref<HTMLButtonElement>; open: boolean; controls: string; label: string; onClick: () => void;
}) {
  return (
    <button ref={ref} type="button" className="menu-btn" aria-expanded={open} aria-controls={controls} onClick={onClick}>
      <i aria-hidden="true"><b /><b /><b /></i>
      <span>{label}</span>
    </button>
  );
}
