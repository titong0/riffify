const BgImage = ({ url }: { url: string }) => (
  <div
    style={{ backgroundImage: `url('${url}')`, backgroundSize: "100% auto" }}
    className="fixed top-0 w-full h-screen bg-contain -z-50 artist-bg"
  />
);

export default BgImage;
