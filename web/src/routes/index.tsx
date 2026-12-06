import { createFileRoute } from "@tanstack/react-router";
import Hero from "../components/Hero";
import Search from "../components/Search";
import FavoritesSlider from "../components/common/FavoritesSlider";
import { t } from "../i18n";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <div>
      <title>{t.home.title}</title>
      <Hero />
      <div className="flex justify-center">
        <div className="w-full max-w-2xl m-2">
          <Search />
          <FavoritesSlider />
        </div>
      </div>
    </div>
  );
}
