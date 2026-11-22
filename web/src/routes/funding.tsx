import { createFileRoute } from "@tanstack/react-router";
import { t } from "../i18n";

export const Route = createFileRoute("/funding")({
  component: Funding,
});

function Funding() {
  const f = t.funding;
  return (
    <>
      <title>{f.pageTitle}</title>
      <div className="flex justify-center w-full p-2 mt-12">
        <div className="w-full h-auto max-w-lg p-2 text-black bg-gray-200 rounded-box">
          <h2 className="m-1 my-3 text-4xl font-bold text-center text-green-500">{f.title}</h2>
          <p>
            {f.p1Before}
            <span className="text-red-700">{f.p1Red}</span>
            {f.p1After}
          </p>
          <h3 className="my-2 text-2xl italic text-center animate-bounce">{f.noMoney}</h3>
          <p>
            {f.p2} <img className="inline w-6 h-6" src="/pleading-face.png" alt="" />
          </p>
          <h3 className="my-2 text-2xl italic text-center text-green-600">{f.okLink}</h3>
          <p className="mb-2">{f.clickImage}</p>
          <a className="block w-1/2" href="https://www.paypal.com/paypalme/titong0">
            <img className="w-full" src="/POROTO.png" alt="PayPal" />
          </a>
        </div>
      </div>
    </>
  );
}
