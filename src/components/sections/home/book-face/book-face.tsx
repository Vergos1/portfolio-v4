import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { IMG_W, IMG_H } from '@/constants';
import { CoverVideo } from '@/components/ui';
import type { Project } from '@/types';

export function BookFace({ p, side, i, extra = '' }: { p: Project; side: 'left' | 'right'; i: number; extra?: string }) {
  return (
    <article className={`${extra} pg ${side}`.trim()} data-href={`/works/${p.slug}`} aria-labelledby={`bp-${p.slug}`}>
      <div className="ph"><h3 id={`bp-${p.slug}`}><Link href={`/works/${p.slug}`} style={{ textDecoration: 'none' }}>{p.title}</Link></h3><span className="yr">{p.year}</span></div>
      <div className="shot"><Image src={p.cover} width={IMG_W} height={IMG_H} alt={`${p.title}: ${p.role}`} sizes="(max-width: 900px) 100vw, 50vw" />{p.video && <CoverVideo video={p.video} host=".pg" />}</div>
      <div className="info"><p><span>{p.short}</span><span className="st">{p.stack}</span></p><div className="res"><span>{p.result.big}</span><small>{p.result.label}</small></div></div>
      <span className="folio">{i + 4}</span>{side === 'right' && extra ? <span className="shade" /> : null}
    </article>
  );
}
