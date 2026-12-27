import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DemoBadge, EmptyState, PageHead, ShareButton } from '../components/ui';
import { DEMO_NEWS, NEWS_CATEGORIES } from '../data/demo';
import { photoFor } from '../data/photos';

export function NewsList() {
  const [cat, setCat] = useState('All');
  const [query, setQuery] = useState('');
  const items = DEMO_NEWS.filter((a) =>
    (cat === 'All' || a.category === cat) &&
    (a.title + a.excerpt).toLowerCase().includes(query.toLowerCase()));
  const [lead, ...rest] = items;
  return (
    <>
      <PageHead eyebrow="News" title="Cricket newsroom" demo
        sub="Sample editorial content showing the full news experience. Real stories arrive with a licensed feed or your own CMS — demo articles are labelled, never passed off as real reporting." />
      <div className="flex gap-3 flex-wrap items-center mb-8">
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
        <div className="grid gap-12">
          {lead && (
            <article className="grid lg:grid-cols-2 gap-8 items-center">
              <Link to={`/news/${lead.slug}`} className="photo-frame block" style={{ height: 380 }}>
                <img src={photoFor(DEMO_NEWS.indexOf(lead), 1200)} alt="Cricket photography illustrating the lead story" className="photo" />
              </Link>
              <div>
                <p className="flex gap-2 items-center"><span className="chip-tag">{lead.category}</span><DemoBadge text="Sample" /></p>
                <h2 className="display text-4xl font-bold leading-tight mt-3">
                  <Link className="title-link" to={`/news/${lead.slug}`}>{lead.title}</Link>
                </h2>
                <p className="muted text-lg mt-3">{lead.excerpt}</p>
                <p className="muted text-sm mt-4 font-medium">{lead.author} · {lead.date} · {lead.readMins} min read</p>
              </div>
            </article>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {rest.map((a) => (
              <article key={a.slug}>
                <Link to={`/news/${a.slug}`} className="photo-frame block" style={{ height: 190 }}>
                  <img src={photoFor(DEMO_NEWS.indexOf(a), 800)} alt="" className="photo" loading="lazy" />
                </Link>
                <p className="flex gap-2 items-center mt-4"><span className="chip-tag">{a.category}</span><DemoBadge text="Sample" /></p>
                <h2 className="display text-xl font-bold leading-snug mt-2"><Link className="title-link" to={`/news/${a.slug}`}>{a.title}</Link></h2>
                <p className="muted text-sm mt-2">{a.excerpt}</p>
                <p className="muted text-xs mt-3 font-medium">{a.author} · {a.date} · {a.readMins} min read</p>
              </article>
            ))}
          </div>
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
    <article className="grid gap-8">
      <header className="max-w-4xl">
        <p className="eyebrow">{a.category} <DemoBadge text="Sample article" /></p>
        <h1 className="display text-4xl md:text-6xl font-bold leading-[1.04] mt-3">{a.title}</h1>
        <p className="muted text-xl mt-4 leading-relaxed">{a.excerpt}</p>
        <div className="flex items-center gap-4 flex-wrap mt-6 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
          <span className="avatar" aria-hidden="true">{a.author.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
          <p className="text-sm"><strong className="block">{a.author}</strong>
            <span className="muted">{a.date} · {a.readMins} min read</span></p>
          <div className="flex gap-3 flex-wrap ml-auto">
            <ShareButton label="Article" />
            <Link className="btn btn-ghost" to="/news">All news</Link>
          </div>
        </div>
      </header>
      <figure className="photo-frame" style={{ height: 'min(56vh, 520px)' }}>
        <img src={photoFor(DEMO_NEWS.indexOf(a), 1600)} alt="Cricket photography illustrating this story" className="photo" />
        <div className="photo-shade" />
        <figcaption className="absolute bottom-4 left-5 text-sm font-semibold" style={{ color: '#f5f7fa' }}>
          Krikbuzz Live · Demo editorial photography
        </figcaption>
      </figure>
      <section className="max-w-3xl grid gap-5 leading-[1.85] text-[1.06rem]">
        {a.body.map((p, i) => (
          <p key={p.slice(0, 24)} className={i === 0 ? 'text-xl leading-relaxed' : undefined}>{p}</p>
        ))}
      </section>
      <section aria-label="Related news" className="mt-4">
        <div className="section-head"><h2>Related stories</h2></div>
        <div className="grid sm:grid-cols-3 gap-x-8 gap-y-10">
          {related.map((r) => (
            <article key={r.slug}>
              <Link to={`/news/${r.slug}`} className="photo-frame block" style={{ height: 170 }}>
                <img src={photoFor(DEMO_NEWS.indexOf(r), 800)} alt="" className="photo" loading="lazy" />
              </Link>
              <p className="mt-3"><span className="chip-tag">{r.category}</span></p>
              <h3 className="display text-lg font-bold leading-snug mt-2"><Link className="title-link" to={`/news/${r.slug}`}>{r.title}</Link></h3>
              <p className="muted text-sm mt-1.5">{r.excerpt}</p>
            </article>
          ))}
        </div>
      </section>
    </article>
  );
}
