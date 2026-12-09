import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { api } from "../../api/courses";
import DocumentText from "../../components/DocumentText";
import { legalLinks } from "../../components/legalLinks";
import "../../styles/LegalDocument.css";

export default function ContentPage({ slug, title }) {
  const [d, setD] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api("/content/" + slug)
      .then((page) => { if (active) setD(page); })
      .catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (d && /^#szakasz-\d+$/.test(window.location.hash)) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [d]);

  return (
    <section className="legal-page" aria-labelledby="legal-page-title">
      <div className="container legal-page__inner">
        <header className="legal-page__heading">
          <h1 id="legal-page-title">{d?.title || title}</h1>
          <nav className="legal-page__nav" aria-label="Tájékoztatók">
            {legalLinks.map(({ slug: linkSlug, label }) => (
              <NavLink key={linkSlug} to={"/legal/" + linkSlug}>
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        {error ? (
          <p className="legal-page__status" role="status">{error}</p>
        ) : d ? (
          <DocumentText text={d.body} withContents />
        ) : (
          <p className="legal-page__status" role="status">Betöltés…</p>
        )}
      </div>
    </section>
  );
}
