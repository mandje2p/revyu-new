import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "lucide-react";
import "./landing.css";
import { LandingNav } from "./sections/LandingNav";
import { LandingFooter } from "./sections/Sections";
import { LEGAL_UPDATED_AT, legalDocuments } from "./legal";
import { LANDING_PATH, type LegalPageKey } from "../lib/routes";

/** Page légale publique (mentions légales, confidentialité, CGV) au style de la landing. */
export const LegalPage = ({ page }: { page: LegalPageKey }): JSX.Element => {
  const doc = legalDocuments[page];
  useEffect(() => {
    const previousTitle = window.document.title;
    window.document.title = `${doc.title} · Nina`;
    window.scrollTo(0, 0);
    return () => {
      window.document.title = previousTitle;
    };
  }, [doc.title]);

  return (
    <div className="landing-root nina-scope min-h-screen overflow-x-clip bg-nina-bg p-3 sm:p-4">
      <LandingNav anchorBase={LANDING_PATH} />
      <main className="mx-auto max-w-[880px] px-2 pb-10 pt-12 sm:pt-16">
        <Link to={LANDING_PATH} className="inline-flex items-center gap-2 text-[14px] font-bold text-nina-bordeaux hover:text-nina-bordeaux-ink">
          <ArrowLeftIcon className="h-4 w-4" strokeWidth={2.75} />
          Retour à l'accueil
        </Link>
        <div className="mb-2 mt-6 text-[13px] font-bold text-nina-bordeaux">{doc.eyebrow}</div>
        <h1 className="m-0 font-display text-[clamp(36px,5vw,54px)] font-normal leading-[1.05]">{doc.title}</h1>
        <p className="mt-2 text-[14px] text-nina-muted">Dernière mise à jour : {LEGAL_UPDATED_AT}</p>

        <article className="mt-8 rounded-[28px] bg-nina-card p-6 sm:p-10">
          <p className="m-0 text-[16px] leading-[1.7] text-nina-brown">{doc.intro}</p>
          {doc.sections.map((section, index) => (
            <section key={`${section.title}-${index}`} className={section.title ? "mt-8" : "mt-3"}>
              {section.title ? <h2 className="m-0 mb-3 font-display text-[24px] font-normal leading-tight text-nina-ink">{section.title}</h2> : null}
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="m-0 mb-3 text-[15px] leading-[1.7] text-nina-brown">
                  {paragraph}
                </p>
              ))}
              {section.list ? (
                <ul className="m-0 mb-3 flex list-none flex-col gap-2 p-0">
                  {section.list.map((item) => (
                    <li key={item} className="flex gap-3 rounded-[18px] bg-nina-field px-4 py-3 text-[15px] leading-[1.6] text-nina-brown">
                      <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-nina-bordeaux" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </article>
      </main>
      <LandingFooter />
    </div>
  );
};

export default LegalPage;
