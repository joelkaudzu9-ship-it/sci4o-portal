import Sci4OLoader from "@/components/sci4o-loader";

type RouteLoadingProps = {
  label: string;
  layout?: "cards" | "form" | "table";
};

export default function RouteLoading({ label }: RouteLoadingProps) {
  return (
    <main className="page-loading" aria-label={label}>
      <Sci4OLoader label={label} />
    </main>
  );
}
