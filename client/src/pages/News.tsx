import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DemoBadge, EmptyState, PageHead, ShareButton } from '../components/ui';
import { DEMO_NEWS, NEWS_CATEGORIES } from '../data/demo';

export function NewsList() {
  const [cat, setCat] = useState('All');
  const [query, setQuery] = useState('');
  const items = DEMO_NEWS.filter((a) =>
    (cat === 'All' || a.category === cat) &&
    (a.title + a.excerpt).toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <PageHead eyebrow="News" title="Cricket newsroom" demo
        sub="Sample editorial content showing the full news experience. Real stories arrive with a licensed feed or your own CMS — demo articles are labelled, never passed off as real reporting." />
      <div className="flex gap-3 flex-wrap items-center mb-6">
        <div className="flex gap-2 flex-wrap" role="group" aria-label="News categories">
          {NEWS_CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
              className={cat === c ? 'filter-chip filter-on' : 'filter-chip'}>{c}</button>
          ))}
        </div>
        <input className="input ml-auto" type="search" placeholder="Search demo news" value={query}
          onChange={(e) => setQuery(e.target.value)} aria-label="Search news" />
      </div>
      {items.length === 0 ? (
        <EmptyState title="No stories found" text="No demo articles match that filter yet."
          action={<button type="button" className="btn btn-primary" onClick={() => { setCat('All'); setQuery(''); }}>Clear filters</button>} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((a, i) => (
            <article key={a.slug} className={`card !p-5 grid gap-3 content-start hover:-translate-y-1 transition-transform ${i === 0 && cat === 'All' && !query ? 'sm:col-span-2 lg:col-span-2' : ''}`}>
              <div className="news-thumb" style={{ background: `linear-gradient(135deg, hsl(${a.hue} 65% 32%), hsl(${(a.hue + 60) % 360} 70% 52%))` }} aria-hidden="true">
                <span>{a.category}</span>
              </div>
              <p className="flex gap-2 items-center"><span className="chip-tag">{a.category}</span><DemoBadge text="Sample" /></p>
              <h2 className="text-lg leading-snug"><Link className="title-link" to={`/news/${a.slug}`}>{a.title}</Link></h2>
              <p className="muted text-sm">{a.excerpt}</p>
              <p className="muted text-xs">{a.author} · {a.date} · {a.readMins} min read</p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export function Article() {
  const { slug } = useParams();
  const a = DEMO_NEWS.find((x) => x.slug === slug);
  if (!a) return <EmptyState title="Story not found" text="That demo article does not exist."
    action={<Link className="btn btn-primary" to="/news">Back to news</Link>} />;
  const related = DEMO_NEWS.filter((x) => x.slug !== a.slug && x.category === a.category)
    .concat(DEMO_NEWS.filter((x) => x.slug !== a.slug && x.category !== a.category)).slice(0, 3);
  return (
    <article className="grid gap-6 max-w-4xl">
      <div>
        <p className="eyebrow">{a.category} <DemoBadge text="Sample article" /></p>
        <h1 className="text-3xl md:text-[2.6rem] font-bold leading-tight mt-2">{a.title}</h1>
        <p className="muted text-lg mt-3">{a.excerpt}</p>
        <p className="muted text-sm mt-3">{a.author} · {a.date} · {a.readMins} min read</p>
        <div className="flex gap-3 flex-wrap mt-5">
          <ShareButton label="Article" />
          <Link className="btn btn-ghost" to="/news">All news</Link>
        </div>
      </div>
      <div className="news-thumb !h-56 !text-base" style={{ background: `linear-gradient(135deg, hsl(${a.hue} 65% 30%), hsl(${(a.hue + 70) % 360} 72% 50%))` }} aria-hidden="true">
        <span>Krikbuzz Live · Demo editorial</span>
      </div>
      <section className="card grid gap-4 leading-[1.85] text-[1.02rem]">
        {a.body.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
      </section>
      <section aria-label="Related news">
        <h2 className="text-2xl font-semibold mb-5">Related stories</h2>
        <div className="grid sm:grid-cols-3 gap-5">
          {related.map((r) => (
            <article key={r.slug} className="card !p-5 grid gap-3 content-start">
              <div className="news-thumb !h-28" style={{ background: `linear-gradient(135deg, hsl(${r.hue} 65% 32%), hsl(${(r.hue + 60) % 360} 70% 52%))` }} aria-hidden="true">
                <span>{r.category}</span>
              </div>
              <h3 className="leading-snug"><Link className="title-link" to={`/news/${r.slug}`}>{r.title}</Link></h3>
              <p className="muted text-sm">{r.excerpt}</p>
            </article>
          ))}
        </div>
      </section>
    </article>
  );
}
