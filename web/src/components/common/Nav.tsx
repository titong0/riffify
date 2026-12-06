import { Link } from "@tanstack/react-router";
import { FaHandsHelping } from "react-icons/fa";
import { lang, switchLang, t } from "../../i18n";
import Logo from "./Logo";

const underline =
  "relative before:absolute before:-bottom-1 before:h-[2px] before:w-0 before:transition-all before:content-[''] before:bg-current hover:before:w-full";

const Nav = () => {
  return (
    <>
      <nav className="fixed top-0 z-30 w-full h-12 px-4 py-2 nav-bar">
        <ul className="flex items-center justify-between h-full px-2">
          <li className={underline.replace("before:-bottom-1", "before:bottom-0")}>
            <Link to="/" aria-label={t.nav.home}>
              <Logo className="h-9" />
            </Link>
          </li>
          <li className="flex items-center gap-5">
            <LanguageSwitch />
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

/** Switches to the other language and stays on the same page. */
function LanguageSwitch() {
  const other = lang === "es" ? "en" : "es";
  return (
    <button type="button" onClick={() => switchLang(other)} lang={other} className={`text-sm ${underline}`}>
      {other === "en" ? "English" : "Español"}
    </button>
  );
}

export default Nav;
