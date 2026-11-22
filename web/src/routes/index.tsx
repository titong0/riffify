import { createFileRoute } from "@tanstack/react-router";
import { brandUI } from "../brand";
import Search from "../components/Search";
import FavoritesSlider from "../components/common/FavoritesSlider";
import { t } from "../i18n";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { Hero } = brandUI;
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
