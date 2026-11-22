import { Link, useRouterState } from "@tanstack/react-router";
import { FaHandsHelping } from "react-icons/fa";
import { brandUI } from "../../brand";
import { BRANDS } from "../../brand/config";
import { site } from "../../brand/site";
import { t } from "../../i18n";

const underline =
  "relative before:absolute before:-bottom-1 before:h-[2px] before:w-0 before:transition-all before:content-[''] before:bg-current hover:before:w-full";

const Nav = () => {
  const { Logo } = brandUI;
  return (
    <>
      <nav className="fixed top-0 z-30 w-full h-12 px-4 py-2 nav-bar">
        <ul className="flex items-center justify-between h-full px-2">
          <li className={underline.replace("before:-bottom-1", "before:bottom-0")}>
            <Link to="/" aria-label={t.nav.home}>
              <Logo className={site.id === "sacala" ? "h-9" : "w-12"} />
            </Link>
          </li>
          <li className="flex items-center gap-5">
            <SisterLink />
            <Link to="/funding" aria-label={t.nav.support} className={underline}>
              <FaHandsHelping size={25} />
            </Link>
          </li>
        </ul>
      </nav>
      <div className="h-12" />
    </>
  );
};

/** Same page on the other-language site (artist ids are shared, so game links carry over). */
function SisterLink() {
  const href = useRouterState({ select: (s) => s.location.href });
  const sister = BRANDS[site.sister.id];
  return (
    <a href={`${sister.siteUrl}${href}`} hrefLang={sister.locale} lang={sister.locale} className={`text-sm ${underline}`}>
      {site.sister.label}
    </a>
  );
}

export default Nav;
